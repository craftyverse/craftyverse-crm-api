import { coreApiHttpClient, HttpClientError } from '@/lib/http/client/http-client'
import type { CoreTypes } from '@craftyverse/types'
import { createInstitutionOnboardingService } from './institution-onboarding.service'

const createRequest = {
  name: 'Craftyverse University',
  type: 'university',
  location: {
    city: 'Sydney',
    state: 'NSW',
    country: 'Australia',
    timezone: 'Australia/Sydney',
  },
  website: 'https://craftyverse.test',
  status: 'active',
} satisfies CoreTypes.institution.CreateInstitutionRequest

const institution = {
  id: 'institution-id',
  facultyCount: 0,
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

const upstreamError = (status: number, data: object) =>
  new HttpClientError({
    cause: new Error('upstream failure'),
    data,
    message: 'Core API request failed',
    status,
  })

describe('createInstitutionOnboardingService', () => {
  const logger = { error: vi.fn() }
  const service = createInstitutionOnboardingService(logger as never)

  afterEach(() => vi.restoreAllMocks())

  describe('createInstitution', () => {
    it('creates an institution through the Core API and returns the response', async () => {
      const post = vi.spyOn(coreApiHttpClient, 'post').mockResolvedValue(institution)

      await expect(service.createInstitution(createRequest)).resolves.toEqual(institution)
      expect(post).toHaveBeenCalledOnce()
      expect(post).toHaveBeenCalledWith('/institution', createRequest)
      expect(logger.error).not.toHaveBeenCalled()
    })

    it('logs and preserves expected Core API errors', async () => {
      const error = upstreamError(409, {
        code: 'INSTITUTION_DOMAIN_CONFLICT',
        message: 'An institution already uses this domain',
      })
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(error)

      await expect(service.createInstitution(createRequest)).rejects.toBe(error)
      expect(logger.error).toHaveBeenCalledOnce()
      expect(logger.error).toHaveBeenCalledWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(failure)

      await expect(service.createInstitution(createRequest)).rejects.toBe(failure)
      expect(logger.error).not.toHaveBeenCalled()
    })
  })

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
        expect(post).toHaveBeenCalledOnce()
        expect(post).toHaveBeenCalledWith('/faculty', payload)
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
      expect(logger.error).toHaveBeenCalledOnce()
      expect(logger.error).toHaveBeenCalledWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(failure)

      await expect(service.createFaculty(request)).rejects.toBe(failure)
      expect(logger.error).not.toHaveBeenCalled()
    })
  })

  describe('retrieveInstitution', () => {
    const param = {
      institutionId: 'institution-id',
    } satisfies CoreTypes.institution.RetrieveInstitutionParam

    it('requests the institution by its path parameter and returns the response unchanged', async () => {
      const response: CoreTypes.institution.RetrieveInstitutionReply = institution
      const get = vi.spyOn(coreApiHttpClient, 'get').mockResolvedValue(response)

      await expect(service.retrieveInstitution(param)).resolves.toBe(response)
      expect(get).toHaveBeenCalledOnce()
      expect(get).toHaveBeenCalledWith('/institution/institution-id')
      expect(logger.error).not.toHaveBeenCalled()
    })

    it.each([
      upstreamError(404, { code: 'INSTITUTION_NOT_FOUND', message: 'Institution not found' }),
      upstreamError(503, { message: 'Database unavailable' }),
      new Error('Connection failed'),
    ])('logs and preserves Error failures: %s', async (error) => {
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(error)

      await expect(service.retrieveInstitution(param)).rejects.toBe(error)
      expect(logger.error).toHaveBeenCalledOnce()
      expect(logger.error).toHaveBeenCalledWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(failure)

      await expect(service.retrieveInstitution(param)).rejects.toBe(failure)
      expect(logger.error).not.toHaveBeenCalled()
    })
  })

  describe('listFaculties', () => {
    const args = {
      param: { institutionId: 'institution-id' },
      queryString: {},
    } satisfies Parameters<typeof service.listFaculties>[0]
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
      type: 'faculty',
      status: 'active',
      description: 'Engineering programs',
      createdAt: institution.createdAt,
      updatedAt: institution.updatedAt,
      deletedAt: null,
    } satisfies CoreTypes.faculty.ListFacultyReply['data'][number]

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
      expect(get).toHaveBeenCalledOnce()
      expect(get).toHaveBeenCalledWith('/faculty/institution-id', { params: args.queryString })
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
      expect(get).toHaveBeenCalledOnce()
      expect(get).toHaveBeenCalledWith('/faculty/institution%2Fa%20b%3Fc%23d%25%C3%A9', {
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
        expect(get).toHaveBeenCalledExactlyOnceWith('/faculty/institution-id', { params: queryString })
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
      expect(logger.error).toHaveBeenCalledOnce()
      expect(logger.error).toHaveBeenCalledWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(failure)

      await expect(service.listFaculties(args)).rejects.toBe(failure)
      expect(logger.error).not.toHaveBeenCalled()
    })
  })

  describe('updateInstitution', () => {
    const args = {
      param: { institutionId: 'institution-id' },
      body: { name: 'Updated University', website: 'https://updated.test' },
    } satisfies Parameters<typeof service.updateInstitution>[0]
    const response: CoreTypes.institution.UpdateInstitutionReply = { ...institution, ...args.body }

    it('patches the institution with the update body and returns the response unchanged', async () => {
      const patch = vi.spyOn(coreApiHttpClient, 'patch').mockResolvedValue(response)

      await expect(service.updateInstitution(args)).resolves.toBe(response)
      expect(patch).toHaveBeenCalledExactlyOnceWith('/institution/institution-id', args.body)
      expect(logger.error).not.toHaveBeenCalled()
    })

    it('forwards a partial update without adding omitted fields', async () => {
      const body = { name: 'Renamed University' } satisfies CoreTypes.institution.UpdateInstitutionRequest
      const partialResponse: CoreTypes.institution.UpdateInstitutionReply = { ...institution, ...body }
      const patch = vi.spyOn(coreApiHttpClient, 'patch').mockResolvedValue(partialResponse)

      await expect(service.updateInstitution({ ...args, body })).resolves.toBe(partialResponse)
      expect(patch).toHaveBeenCalledExactlyOnceWith('/institution/institution-id', body)
      expect(logger.error).not.toHaveBeenCalled()
    })

    it('encodes reserved characters in the institution path parameter', async () => {
      const patch = vi.spyOn(coreApiHttpClient, 'patch').mockResolvedValue(response)

      await expect(
        service.updateInstitution({ ...args, param: { institutionId: 'institution/a b?c#d%é' } }),
      ).resolves.toBe(response)
      expect(patch).toHaveBeenCalledExactlyOnceWith('/institution/institution%2Fa%20b%3Fc%23d%25%C3%A9', args.body)
      expect(logger.error).not.toHaveBeenCalled()
    })

    it.each([
      upstreamError(404, { code: 'INSTITUTION_NOT_FOUND', message: 'Institution not found' }),
      upstreamError(409, { code: 'INSTITUTION_DOMAIN_CONFLICT', message: 'An institution already uses this domain' }),
      upstreamError(503, { message: 'Database unavailable' }),
      new Error('Connection failed'),
    ])('logs and preserves Error failures: %s', async (error) => {
      vi.spyOn(coreApiHttpClient, 'patch').mockRejectedValue(error)

      await expect(service.updateInstitution(args)).rejects.toBe(error)
      expect(logger.error).toHaveBeenCalledOnce()
      expect(logger.error).toHaveBeenCalledWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'patch').mockRejectedValue(failure)

      await expect(service.updateInstitution(args)).rejects.toBe(failure)
      expect(logger.error).not.toHaveBeenCalled()
    })
  })

  describe('listInstitution', () => {
    it('forwards query parameters to the Core API and returns its response', async () => {
      const query = { page: 2, pageSize: 25 }
      const response: CoreTypes.institution.ListInstitutionResponse = {
        data: [institution],
        pagination: {
          page: 2,
          pageSize: 25,
          total: 1,
          totalPages: 1,
        },
      }
      const get = vi.spyOn(coreApiHttpClient, 'get').mockResolvedValue(response)

      await expect(service.listInstitution(query)).resolves.toEqual(response)
      expect(get).toHaveBeenCalledOnce()
      expect(get).toHaveBeenCalledWith('/institution', { params: query })
      expect(logger.error).not.toHaveBeenCalled()
    })

    it('logs and preserves unexpected Core API errors', async () => {
      const error = upstreamError(503, { message: 'Database unavailable' })
      vi.spyOn(coreApiHttpClient, 'get').mockRejectedValue(error)

      await expect(service.listInstitution({})).rejects.toBe(error)
      expect(logger.error).toHaveBeenCalledOnce()
      expect(logger.error).toHaveBeenCalledWith({ err: error }, 'Core API request failed')
    })
  })
})
