import { coreApiHttpClient, HttpClientError } from '@/lib/http/client/http-client'
import { createSubjectService } from './subject.service'

describe('createSubjectService', () => {
  const logger = { error: vi.fn() }
  const service = createSubjectService(logger as never)
  const request = {
    body: {
      code: 'COMP101',
      name: 'Introduction to Computer Science',
      type: 'university',
      status: 'draft',
      institutionId: '11111111-1111-4111-8111-111111111111',
      owningFacultyId: '22222222-2222-4222-8222-222222222222',
    },
    createdBy: '33333333-3333-4333-8333-333333333333',
  } satisfies Parameters<typeof service.createSubject>[0]

  afterEach(() => vi.restoreAllMocks())

  describe('retrieveSubject', () => {
    it.each([
      ['11111111-1111-4111-8111-111111111111', '/subject/11111111-1111-4111-8111-111111111111'],
      ['subject/a b?c#d%é', '/subject/subject%2Fa%20b%3Fc%23d%25%C3%A9'],
    ])('retrieves subject %s using an encoded path and returns the response unchanged', async (subjectId, path) => {
      const response = { ...request.body, id: subjectId }
      const get = vi.spyOn(coreApiHttpClient, 'get').mockResolvedValue(response)

      await expect(service.retrieveSubject({ subjectId })).resolves.toBe(response)

      expect(get).toHaveBeenCalledExactlyOnceWith(path)
      expect(logger.error).not.toHaveBeenCalled()
    })

    it.each([
      new HttpClientError({
        cause: new Error('upstream failure'),
        data: { code: 'SUBJECT_NOT_FOUND', message: 'Subject not found' },
        status: 404,
        message: 'Core API request failed',
      }),
      new HttpClientError({
        cause: new Error('upstream failure'),
        data: { message: 'Unavailable' },
        status: 503,
        message: 'Core API request failed',
      }),
      new Error('Connection failed'),
    ])('logs and preserves Core API Error failures: %s', async (error) => {
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(error)

      await expect(service.retrieveSubject({ subjectId: 'subject-id' })).rejects.toBe(error)

      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(failure)

      await expect(service.retrieveSubject({ subjectId: 'subject-id' })).rejects.toBe(failure)

      expect(logger.error).not.toHaveBeenCalled()
    })
  })

  describe('listSubjectByFaculty', () => {
    it.each([
      undefined,
      {},
      { q: 'COMP101', semester: '1', offeringYear: '2026', subjectLecturer: 'user-id', page: 2, pageSize: 25 },
    ] satisfies Parameters<typeof service.listSubjectByFaculty>[0]['filters'][])(
      'forwards the faculty ID and filters %j and returns the response unchanged',
      async (filters) => {
        const facultyId = request.body.owningFacultyId
        const response = {
          overallSummary: { total: 0, collectionTotal: 0, byType: {}, byProcessingStatus: {} },
          data: [],
          pagination: { page: 1, pageSize: 10, total: 0, totalPages: 0 },
        }
        const get = vi.spyOn(coreApiHttpClient, 'get').mockResolvedValue(response)

        await expect(service.listSubjectByFaculty({ facultyId, ...(filters ? { filters } : {}) })).resolves.toBe(
          response,
        )

        expect(get).toHaveBeenCalledExactlyOnceWith('/subject', { params: { ...filters, facultyId } })
        expect(logger.error).not.toHaveBeenCalled()
      },
    )

    it.each([
      new HttpClientError({
        cause: new Error('upstream failure'),
        data: { message: 'Unavailable' },
        status: 503,
        message: 'Core API request failed',
      }),
      new Error('Connection failed'),
    ])('logs and preserves Core API Error failures: %s', async (error) => {
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(error)

      await expect(
        service.listSubjectByFaculty({
          facultyId: request.body.owningFacultyId,
        }),
      ).rejects.toBe(error)

      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(failure)

      await expect(service.listSubjectByFaculty({ facultyId: request.body.owningFacultyId })).rejects.toBe(failure)

      expect(logger.error).not.toHaveBeenCalled()
    })
  })

  describe('listSubjectByInstitution', () => {
    it('forwards the institution ID without adding q and returns the response unchanged', async () => {
      const institutionId = '11111111-1111-4111-8111-111111111111'
      const response = {
        overallSummary: { total: 0, collectionTotal: 0, byType: {}, byProcessingStatus: {} },
        data: [],
        pagination: { page: 1, pageSize: 10, total: 0, totalPages: 0 },
      }
      const get = vi.spyOn(coreApiHttpClient, 'get').mockResolvedValue(response)

      await expect(service.listSubjectByInstitution({ institutionId })).resolves.toBe(response)

      expect(get).toHaveBeenCalledExactlyOnceWith('/subject', { params: { institutionId } })
      expect(get.mock.calls[0]?.[1]?.params).not.toHaveProperty('q')
      expect(logger.error).not.toHaveBeenCalled()
    })

    it.each([
      {},
      { q: 'computer science' },
      { page: 2, pageSize: 25 },
      {
        facultyId: '22222222-2222-4222-8222-222222222222',
        semester: '1',
        offeringYear: '2026',
        subjectLecturer: 'Ada Lovelace',
        q: 'COMP101',
        page: 2,
        pageSize: 25,
      },
    ] satisfies NonNullable<Parameters<typeof service.listSubjectByInstitution>[0]['filters']>[])(
      'forwards filters %j alongside the institution ID',
      async (fields) => {
        const institutionId = request.body.institutionId
        const filters = Object.freeze({ ...fields })
        const response = {
          overallSummary: { total: 0, collectionTotal: 0, byType: {}, byProcessingStatus: {} },
          data: [],
          pagination: { page: 2, pageSize: 25, total: 0, totalPages: 0 },
        }
        const get = vi.spyOn(coreApiHttpClient, 'get').mockResolvedValue(response)

        await expect(service.listSubjectByInstitution({ institutionId, filters })).resolves.toBe(response)

        expect(get).toHaveBeenCalledExactlyOnceWith('/subject', { params: { institutionId, ...fields } })
        expect(filters).toEqual(fields)
        expect(logger.error).not.toHaveBeenCalled()
      },
    )

    it.each([
      new HttpClientError({
        cause: new Error('upstream failure'),
        data: { message: 'Database unavailable' },
        message: 'Core API request failed',
        status: 503,
      }),
      new Error('Connection failed'),
    ])('logs and preserves Error failures: %s', async (error) => {
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(error)

      await expect(service.listSubjectByInstitution({ institutionId: request.body.institutionId })).rejects.toBe(error)

      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(failure)

      await expect(service.listSubjectByInstitution({ institutionId: request.body.institutionId })).rejects.toBe(
        failure,
      )

      expect(logger.error).not.toHaveBeenCalled()
    })
  })

  describe('createSubject', () => {
    it.each([
      {},
      {
        abbreviatedName: 'Intro to CS',
        description: 'An introduction to computing',
        themeColor: '#123456',
        brandImageAssetId: '44444444-4444-4444-8444-444444444444',
      },
      { abbreviatedName: '', description: '' },
    ])('posts subject fields %j with the creator ID and returns the response unchanged', async (fields) => {
      const body = Object.freeze({ ...request.body, ...fields })
      const response = { ...body, id: 'subject-id' }
      const post = vi.spyOn(coreApiHttpClient, 'post').mockResolvedValue(response)

      await expect(service.createSubject({ ...request, body })).resolves.toBe(response)

      expect(post).toHaveBeenCalledExactlyOnceWith('/subject', {
        ...body,
        createdById: request.createdBy,
      })
      expect(body).not.toHaveProperty('createdById')
      expect(logger.error).not.toHaveBeenCalled()
    })

    it('uses the supplied creator ID even if the body contains a creator ID', async () => {
      const body = { ...request.body, createdById: 'untrusted-user-id' }
      const post = vi.spyOn(coreApiHttpClient, 'post').mockResolvedValue({ id: 'subject-id' })

      await service.createSubject({ ...request, body })

      expect(post).toHaveBeenCalledExactlyOnceWith('/subject', {
        ...request.body,
        createdById: request.createdBy,
      })
      expect(body.createdById).toBe('untrusted-user-id')
    })

    it.each([
      new HttpClientError({
        cause: new Error('upstream failure'),
        data: { code: 'SUBJECT_CODE_CONFLICT', message: 'Subject already exists' },
        message: 'Core API request failed',
        status: 409,
      }),
      new HttpClientError({
        cause: new Error('upstream failure'),
        data: { message: 'Database unavailable' },
        message: 'Core API request failed',
        status: 503,
      }),
      new Error('Connection failed'),
    ])('logs and preserves Error failures: %s', async (error) => {
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(error)

      await expect(service.createSubject(request)).rejects.toBe(error)

      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(failure)

      await expect(service.createSubject(request)).rejects.toBe(failure)

      expect(logger.error).not.toHaveBeenCalled()
    })
  })
})
