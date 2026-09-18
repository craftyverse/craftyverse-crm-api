import { createApp } from '@/app'
import { HttpClientError } from '@/lib/http/client/http-client'
import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import { listFacultyController, ListFacultyRouteOptions, ListFacultySchema } from './list-faculty.controller'

describe('ListFacultySchema', () => {
  it('defines parameter, pagination, and response schemas and requires authentication', () => {
    expect(ListFacultySchema).toEqual({
      description: 'List faculties',
      tags: ['institution-onboarding'],
      querystring: CrmType.institutionOnboarding.ListFacultyQueryStringSchema,
      params: CrmType.institutionOnboarding.ListFacultyParamSchema,
      response: {
        ...ApiErrorResponseSchemas,
        200: CrmType.institutionOnboarding.ListFacultyReplySchema,
      },
    })
    expect(ListFacultyRouteOptions).toEqual({
      config: { requiresAccessToken: true },
      schema: ListFacultySchema,
    })
  })
})

describe('listFacultyController', () => {
  const pagination = { page: 2, pageSize: 25, total: 26, totalPages: 2 }

  const setup = (params: Record<string, string> = { institutionId: 'institution-id' }, query = {}) => {
    const listFaculties = vi.fn()
    const institutionOnboarding = vi.fn().mockReturnValue({ listFaculties })
    const log = { error: vi.fn() }
    const request = { params, query, log, server: { services: { institutionOnboarding } } }
    const reply = { status: vi.fn().mockReturnThis(), send: vi.fn().mockReturnThis() }
    const invoke = () =>
      listFacultyController(
        request as unknown as Parameters<typeof listFacultyController>[0],
        reply as unknown as Parameters<typeof listFacultyController>[1],
      )
    return { listFaculties, institutionOnboarding, request, reply, invoke }
  }

  it.each([{}, { page: 2 }, { pageSize: 25 }, { page: 2, pageSize: 25 }])(
    'forwards pagination %j and maps every faculty to its public fields',
    async (query) => {
      const { listFaculties, institutionOnboarding, request, reply, invoke } = setup(
        { institutionId: 'institution-id' },
        query,
      )
      listFaculties.mockResolvedValue({
        data: [
          { id: 'faculty-1', name: 'Engineering', code: 'ENG', description: 'Engineering programs', createdBy: {} },
          { id: 'faculty-2', name: 'Science', code: 'SCI', description: '' },
          { id: 'faculty-3', name: 'Arts', code: 'ART', description: undefined },
        ],
        pagination,
      })

      await expect(invoke()).resolves.toBe(reply)
      expect(institutionOnboarding).toHaveBeenCalledExactlyOnceWith(request.log)
      expect(listFaculties).toHaveBeenCalledExactlyOnceWith({ param: request.params, queryString: query })
      expect(reply.status).toHaveBeenCalledExactlyOnceWith(200)
      expect(reply.send).toHaveBeenCalledExactlyOnceWith({
        data: [
          { name: 'Engineering', code: 'ENG', description: 'Engineering programs' },
          { name: 'Science', code: 'SCI', description: '' },
          { name: 'Arts', code: 'ART' },
        ],
        pagination,
      })
      expect(reply.send.mock.calls[0]?.[0].data[2]).not.toHaveProperty('description')
      expect(reply.send.mock.calls[0]?.[0].pagination).toBe(pagination)
      expect(request.log.error).not.toHaveBeenCalled()
    },
  )

  it('returns an empty faculty list with its pagination metadata', async () => {
    const { listFaculties, reply, invoke } = setup()
    const response = { data: [], pagination: { page: 1, pageSize: 25, total: 0, totalPages: 0 } }
    listFaculties.mockResolvedValue(response)

    await expect(invoke()).resolves.toBe(reply)
    expect(reply.status).toHaveBeenCalledExactlyOnceWith(200)
    expect(reply.send).toHaveBeenCalledExactlyOnceWith(response)
  })

  it.each([{}, { institutionId: '' }])('rejects missing or empty institution IDs: %j', async (params) => {
    const { listFaculties, request, reply, invoke } = setup(params)

    await expect(invoke()).rejects.toMatchObject({ statusCode: 400, message: 'no params provided' })
    expect(request.log.error).toHaveBeenCalledExactlyOnceWith({ message: 'no params provided' })
    expect(listFaculties).not.toHaveBeenCalled()
    expect(reply.status).not.toHaveBeenCalled()
    expect(reply.send).not.toHaveBeenCalled()
  })

  it.each([
    new HttpClientError({
      cause: new Error('Institution not found'),
      data: { code: 'INSTITUTION_NOT_FOUND', message: 'Institution not found' },
      message: 'Core API request failed',
      status: 404,
    }),
    new Error('Connection failed'),
    { reason: 'unexpected failure' },
  ])('propagates service failures unchanged: %s', async (error) => {
    const { listFaculties, reply, invoke } = setup()
    listFaculties.mockRejectedValue(error)

    await expect(invoke()).rejects.toBe(error)
    expect(reply.status).not.toHaveBeenCalled()
    expect(reply.send).not.toHaveBeenCalled()
  })
})

describe('GET /institution-onboarding/faculty/:institutionId', () => {
  it.each([
    { name: 'missing authentication', query: '?page=1&pageSize=25', cookie: '', status: 401 },
    { name: 'invalid page', query: '?page=invalid&pageSize=25', cookie: 'access_token=valid', status: 400 },
    { name: 'invalid page size', query: '?page=1&pageSize=invalid', cookie: 'access_token=valid', status: 400 },
  ])('rejects $name before resolving the service', async ({ query, cookie, status }) => {
    const listFaculties = vi.fn()
    const institutionOnboarding = vi.fn().mockReturnValue({ listFaculties })
    const app = await createApp({
      logger: false,
      services: {
        institutionOnboarding,
        auth: vi.fn().mockReturnValue({ verifyAccessToken: vi.fn().mockResolvedValue({ sub: 'auth0|admin' }) }),
      },
    })

    try {
      const response = await app.inject({
        method: 'GET',
        url: `/institution-onboarding/faculty/institution-id${query}`,
        headers: { cookie },
      })

      expect(response.statusCode).toBe(status)
      expect(response.json().code).toBe(status === 401 ? 'UNAUTHORIZED' : 'VALIDATION_ERROR')
      expect(institutionOnboarding).not.toHaveBeenCalled()
      expect(listFaculties).not.toHaveBeenCalled()
    } finally {
      await app.close()
    }
  })

  it('registers the route and forwards institution and pagination parameters', async () => {
    const institutionId = '1b58a808-b4d6-4f06-88bc-5491e03bc173'
    const response = {
      data: [{ name: 'Engineering', code: 'ENG', description: 'Engineering programs' }],
      pagination: { page: 2, pageSize: 25, total: 26, totalPages: 2 },
    }
    const listFaculties = vi.fn().mockResolvedValue(response)
    const app = await createApp({
      logger: false,
      services: {
        institutionOnboarding: vi.fn().mockReturnValue({ listFaculties }),
        auth: vi.fn().mockReturnValue({
          verifyAccessToken: vi.fn().mockResolvedValue({ sub: 'auth0|platform-admin' }),
        }),
      },
    })

    try {
      const result = await app.inject({
        method: 'GET',
        url: `/institution-onboarding/faculty/${institutionId}?page=2&pageSize=25`,
        headers: { cookie: 'access_token=valid-access-token' },
      })

      expect(result.statusCode).toBe(200)
      expect(result.json()).toEqual(response)
      expect(listFaculties).toHaveBeenCalledExactlyOnceWith({
        param: { institutionId },
        queryString: { page: 2, pageSize: 25 },
      })
    } finally {
      await app.close()
    }
  })
})
