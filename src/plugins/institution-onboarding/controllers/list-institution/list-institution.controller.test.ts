import { HttpClientError } from '@/lib/http/client/http-client'
import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import {
  listInstitutionController,
  ListInstitutionRouteOptions,
  ListInstitutionSchema,
} from '@/plugins/institution-onboarding/controllers/list-institution/list-institution.controller'
import { CrmType, type CoreTypes } from '@craftyverse/types'

describe('ListInstitutionSchema', () => {
  it('defines pagination and response schemas and requires authentication', () => {
    expect(ListInstitutionSchema).toEqual({
      description: 'List institutions',
      tags: ['institution-onboarding'],
      querystring: CrmType.institutionOnboarding.ListInstitutionQueryStringSchema,
      response: {
        ...ApiErrorResponseSchemas,
        200: CrmType.institutionOnboarding.ListInstitutionResponseSchema,
      },
    })
    expect(ListInstitutionRouteOptions).toEqual({
      config: { requiresAccessToken: true },
      schema: ListInstitutionSchema,
    })
  })
})

describe('listInstitutionController', () => {
  const pagination = { page: 2, pageSize: 25, total: 27, totalPages: 2 }
  const institution = {
    id: 'institution-id',
    name: 'Craftyverse University',
    type: 'university',
    status: 'active',
    facultyCount: 3,
    website: 'https://craftyverse.test',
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
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
  } satisfies CoreTypes.institution.ListInstitutionResponse['data'][number]

  const setup = (query: CrmType.institutionOnboarding.ListInstitutionQueryString = { page: 2, pageSize: 25 }) => {
    const listInstitution = vi.fn()
    const institutionOnboarding = vi.fn().mockReturnValue({ listInstitution })
    const log = { error: vi.fn() }
    const request = { query, log, server: { services: { institutionOnboarding } } }
    const reply = { status: vi.fn().mockReturnThis(), send: vi.fn().mockReturnThis() }
    const invoke = () =>
      listInstitutionController(
        request as unknown as Parameters<typeof listInstitutionController>[0],
        reply as unknown as Parameters<typeof listInstitutionController>[1],
      )
    return { listInstitution, institutionOnboarding, request, reply, invoke }
  }

  it('forwards pagination and maps every institution to its public fields', async () => {
    const { listInstitution, institutionOnboarding, request, reply, invoke } = setup()
    const response: CoreTypes.institution.ListInstitutionResponse = {
      data: [
        {
          ...institution,
          brandImageAssetId: 'brand-image-id',
          logoAssetId: 'http://localhost:4566/craftyverse-assets/documents/user/logos/logo.png',
        },
        { ...institution, id: 'second-institution-id', name: 'Second University' },
      ],
      pagination,
    }
    listInstitution.mockResolvedValue(response)

    await expect(invoke()).resolves.toBe(reply)
    expect(institutionOnboarding).toHaveBeenCalledExactlyOnceWith(request.log)
    expect(listInstitution).toHaveBeenCalledExactlyOnceWith({ page: 2, pageSize: 25 })
    expect(reply.status).toHaveBeenCalledExactlyOnceWith(200)
    expect(reply.send).toHaveBeenCalledExactlyOnceWith({
      data: [
        {
          id: 'institution-id',
          name: 'Craftyverse University',
          type: 'university',
          InstitutionImageAssetId: 'brand-image-id',
          logoAssetId: 'http://localhost:4566/craftyverse-assets/documents/user/logos/logo.png',
          location: { city: 'Sydney', state: 'NSW' },
          courseCount: 0,
          facultyCount: 3,
          resourceCount: 0,
          edititedAdmins: [],
          status: 'active',
        },
        {
          id: 'second-institution-id',
          name: 'Second University',
          type: 'university',
          location: { city: 'Sydney', state: 'NSW' },
          courseCount: 0,
          facultyCount: 3,
          resourceCount: 0,
          edititedAdmins: [],
          status: 'active',
        },
      ],
      pagination,
    })
    expect(reply.send.mock.calls[0]?.[0].data[1]).not.toHaveProperty('InstitutionImageAssetId')
    expect(reply.send.mock.calls[0]?.[0].data[1]).not.toHaveProperty('logoAssetId')
    expect(reply.send.mock.calls[0]?.[0].pagination).toBe(pagination)
    expect(request.log.error).not.toHaveBeenCalled()
  })

  it('returns an empty institution list with its pagination metadata', async () => {
    const { listInstitution, reply, invoke } = setup({ page: 1, pageSize: 20 })
    const response: CoreTypes.institution.ListInstitutionResponse = {
      data: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
    }
    listInstitution.mockResolvedValue(response)

    await expect(invoke()).resolves.toBe(reply)
    expect(listInstitution).toHaveBeenCalledExactlyOnceWith({ page: 1, pageSize: 20 })
    expect(reply.status).toHaveBeenCalledExactlyOnceWith(200)
    expect(reply.send).toHaveBeenCalledExactlyOnceWith(response)
  })

  it.each([{}, { page: 1 }, { pageSize: 20 }, { page: 0, pageSize: 20 }, { page: 1, pageSize: 0 }])(
    'rejects missing or zero pagination values: %j',
    async (query) => {
      const { listInstitution, request, reply, invoke } = setup(query)

      await expect(invoke()).rejects.toMatchObject({
        statusCode: 400,
        message: 'invalid query string provided',
      })
      expect(request.log.error).toHaveBeenCalledExactlyOnceWith({ message: 'invalid query string provided' })
      expect(listInstitution).not.toHaveBeenCalled()
      expect(reply.status).not.toHaveBeenCalled()
      expect(reply.send).not.toHaveBeenCalled()
    },
  )

  it.each([
    new HttpClientError({
      cause: new Error('Database unavailable'),
      data: { message: 'Database unavailable' },
      message: 'Core API request failed',
      status: 503,
    }),
    new Error('Connection failed'),
    { reason: 'unexpected failure' },
  ])('propagates service failures unchanged: %s', async (error) => {
    const { listInstitution, reply, invoke } = setup()
    listInstitution.mockRejectedValue(error)

    await expect(invoke()).rejects.toBe(error)
    expect(listInstitution).toHaveBeenCalledExactlyOnceWith({ page: 2, pageSize: 25 })
    expect(reply.status).not.toHaveBeenCalled()
    expect(reply.send).not.toHaveBeenCalled()
  })
})
