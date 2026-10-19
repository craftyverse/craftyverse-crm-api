import { coreApiHttpClient, HttpClientError } from '@/lib/http/client/http-client'
import type { CoreTypes } from '@craftyverse/types'
import { createFacultyService } from '@/plugins/faculty/service/faculty.service'

const institution = {
  id: 'institution-id',
  facultyCount: 1,
  name: 'Craftyverse University',
  type: 'university',
  location: {
    id: 'location-id',
    city: 'Sydney',
    state: 'NSW',
    country: 'Australia',
    timezone: 'Australia/Sydney',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
  },
  website: 'https://craftyverse.test',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null,
} satisfies CoreTypes.institution.CreateInstitutionReply

const faculty = {
  id: 'faculty-id',
  institution,
  createdBy: {
    id: 'user-id',
    auth0UserId: 'auth0|user-id',
    email: 'admin@craftyverse.test',
    firstName: 'Test',
    lastName: 'Admin',
    status: 'verified',
    otpHash: null,
    otpHashExpiration: null,
    otpAttempts: 0,
    otpLastSentAt: null,
    createdAt: institution.createdAt,
    updatedAt: institution.updatedAt,
    deletedAt: null,
    role: 'platform-admin',
  },
  name: 'Faculty of Engineering',
  code: 'ENG',
  iconKey: 'engineering',
  colorKey: 'blue',
  type: 'faculty',
  status: 'active',
  description: 'Engineering programs',
  subjectCount: 0,
  resourceCount: 0,
  createdAt: institution.createdAt,
  updatedAt: institution.updatedAt,
  deletedAt: null,
} satisfies CoreTypes.faculty.ListFacultyReply['data'][number]

const upstreamError = (status: number, data: object) =>
  new HttpClientError({
    cause: new Error('upstream failure'),
    data,
    message: 'Core API request failed',
    status,
  })

describe('createFacultyService', () => {
  const logger = { error: vi.fn() }
  const service = createFacultyService(logger as never)
  const args = {
    param: { institutionId: 'institution-id' },
    queryString: {},
  } satisfies Parameters<typeof service.listFaculties>[0]

  afterEach(() => vi.restoreAllMocks())

  describe('createFaculty', () => {
    const request = {
      institutionId: 'institution-id',
      createdById: 'user-id',
      name: 'Faculty of Engineering',
      code: 'ENG',
      type: 'faculty',
      status: 'active',
    } satisfies CoreTypes.faculty.CreateFacultyRequest

    it.each([undefined, 'Engineering programs', ''])(
      'posts the faculty request unchanged with description %j',
      async (description) => {
        const payload = description === undefined ? request : { ...request, description }
        const response = { ...payload, id: 'faculty-id', institution }
        const post = vi.spyOn(coreApiHttpClient, 'post').mockResolvedValue(response)

        await expect(service.createFaculty(payload)).resolves.toBe(response)
        expect(post).toHaveBeenCalledExactlyOnceWith('/faculty', payload)
        expect(logger.error).not.toHaveBeenCalled()
      },
    )

    it.each([
      upstreamError(409, { code: 'FACULTY_CODE_CONFLICT', message: 'Faculty already exists' }),
      upstreamError(503, { message: 'Database unavailable' }),
      new Error('Connection failed'),
    ])('logs and preserves Error failures: %s', async (error) => {
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(error)

      await expect(service.createFaculty(request)).rejects.toBe(error)
      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(failure)

      await expect(service.createFaculty(request)).rejects.toBe(failure)
      expect(logger.error).not.toHaveBeenCalled()
    })
  })

  describe('listFaculties', () => {
    it.each([
      { name: 'empty', data: [] },
      { name: 'populated', data: [faculty] },
    ])('returns $name faculty data and pagination unchanged', async ({ data }) => {
      const response: CoreTypes.faculty.ListFacultyReply = {
        data,
        pagination: { page: 1, pageSize: 25, total: data.length, totalPages: data.length },
      }
      const get = vi.spyOn(coreApiHttpClient, 'get').mockResolvedValue(response)

      await expect(service.listFaculties(args)).resolves.toBe(response)
      expect(get).toHaveBeenCalledExactlyOnceWith('/faculty/institution/institution-id', { params: args.queryString })
      expect(logger.error).not.toHaveBeenCalled()
    })

    it('encodes reserved characters in the institution path parameter', async () => {
      const response: CoreTypes.faculty.ListFacultyReply = {
        data: [],
        pagination: { page: 1, pageSize: 25, total: 0, totalPages: 0 },
      }
      const get = vi.spyOn(coreApiHttpClient, 'get').mockResolvedValue(response)

      await expect(service.listFaculties({ ...args, param: { institutionId: 'institution/a b?c#d%é' } })).resolves.toBe(
        response,
      )
      expect(get).toHaveBeenCalledExactlyOnceWith('/faculty/institution/institution%2Fa%20b%3Fc%23d%25%C3%A9', {
        params: args.queryString,
      })
      expect(logger.error).not.toHaveBeenCalled()
    })

    it.each([{ page: 2 }, { pageSize: 25 }, { page: 2, pageSize: 25 }])(
      'forwards pagination options %j to the Core API',
      async (queryString) => {
        const response: CoreTypes.faculty.ListFacultyReply = {
          data: [faculty],
          pagination: { page: 2, pageSize: 25, total: 26, totalPages: 2 },
        }
        const get = vi.spyOn(coreApiHttpClient, 'get').mockResolvedValue(response)

        await expect(service.listFaculties({ ...args, queryString })).resolves.toBe(response)
        expect(get).toHaveBeenCalledExactlyOnceWith('/faculty/institution/institution-id', { params: queryString })
        expect(logger.error).not.toHaveBeenCalled()
      },
    )

    it.each([
      upstreamError(404, { code: 'INSTITUTION_NOT_FOUND', message: 'Institution not found' }),
      upstreamError(503, { message: 'Database unavailable' }),
      new Error('Connection failed'),
    ])('logs and preserves Error failures: %s', async (error) => {
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(error)

      await expect(service.listFaculties(args)).rejects.toBe(error)
      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(failure)

      await expect(service.listFaculties(args)).rejects.toBe(failure)
      expect(logger.error).not.toHaveBeenCalled()
    })
  })

  describe('retrieveFaculty', () => {
    it.each([
      ['faculty-id', '/faculty/faculty-id'],
      ['faculty/a b?c#d%é', '/faculty/faculty%2Fa%20b%3Fc%23d%25%C3%A9'],
    ])('retrieves faculty %s using an encoded path parameter', async (facultyId, path) => {
      const response: CoreTypes.faculty.RetrieveFacultyReply = faculty
      const get = vi.spyOn(coreApiHttpClient, 'get').mockResolvedValue(response)

      await expect(service.retrieveFaculty({ facultyId })).resolves.toBe(response)
      expect(get).toHaveBeenCalledExactlyOnceWith(path)
      expect(logger.error).not.toHaveBeenCalled()
    })

    it('preserves and logs a Core API failure', async () => {
      const error = upstreamError(404, { code: 'FACULTY_NOT_FOUND', message: 'Faculty not found' })
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(error)

      await expect(service.retrieveFaculty({ facultyId: 'faculty-id' })).rejects.toBe(error)
      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ err: error }, 'Core API request failed')
    })
  })

  describe('updateFaculty', () => {
    it.each([
      { name: 'Faculty of Science' },
      { description: '' },
      { status: 'approved' as const },
      {
        name: 'Faculty of Science',
        code: 'SCI',
        type: 'faculty',
        description: 'Science programs',
        status: 'active' as const,
        iconKey: 'science',
        colorKey: 'green',
      },
    ])('patches the faculty request unchanged with fields %j', async (fields) => {
      const request: CoreTypes.faculty.UpdateFacultyRequest = {
        facultyId: 'faculty-id',
        fields,
      }
      const response: CoreTypes.faculty.UpdateFacultyReply = {
        ...faculty,
        ...fields,
      }
      const patch = vi.spyOn(coreApiHttpClient, 'patch').mockResolvedValue(response)

      await expect(service.updateFaculty(request)).resolves.toBe(response)
      expect(patch).toHaveBeenCalledExactlyOnceWith('/faculty', request)
      expect(logger.error).not.toHaveBeenCalled()
    })

    it.each([
      upstreamError(404, { code: 'FACULTY_NOT_FOUND', message: 'Faculty not found' }),
      upstreamError(409, { code: 'FACULTY_CODE_CONFLICT', message: 'Faculty code already exists' }),
      upstreamError(503, { message: 'Database unavailable' }),
      new Error('Connection failed'),
    ])('logs and preserves Error failures: %s', async (error) => {
      const request: CoreTypes.faculty.UpdateFacultyRequest = {
        facultyId: 'faculty-id',
        fields: { name: 'Faculty of Science' },
      }
      vi.spyOn(coreApiHttpClient, 'patch').mockRejectedValue(error)

      await expect(service.updateFaculty(request)).rejects.toBe(error)
      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const request: CoreTypes.faculty.UpdateFacultyRequest = {
        facultyId: 'faculty-id',
        fields: { name: 'Faculty of Science' },
      }
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'patch').mockRejectedValue(failure)

      await expect(service.updateFaculty(request)).rejects.toBe(failure)
      expect(logger.error).not.toHaveBeenCalled()
    })
  })
})
