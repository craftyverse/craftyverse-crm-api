import { HttpClientError } from '@/lib/http/client/http-client'
import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import {
  listFacultyController,
  ListFacultyRouteOptions,
  ListFacultySchema,
} from '@/plugins/faculty/controllers/list-faculty/list-faculty.controller'
import { CrmType } from '@craftyverse/types'

describe('ListFacultySchema', () => {
  it('defines the list-faculty route schema', () => {
    expect(ListFacultySchema).toEqual({
      description: 'List faculties with enriched data',
      tags: ['faculty'],
      params: CrmType.faculty.ListFacultyParamSchema,
      response: {
        ...ApiErrorResponseSchemas,
        200: CrmType.faculty.ListFacultyReplySchema,
      },
    })
  })

  it('requires an authenticated request', () => {
    expect(ListFacultyRouteOptions).toEqual({
      config: { requiresAccessToken: true },
      schema: ListFacultySchema,
    })
  })
})

describe('listFacultyController', () => {
  const setup = (params: Record<string, string> = { institutionId: 'institution-id' }) => {
    const listFaculties = vi.fn()
    const faculty = vi.fn().mockReturnValue({ listFaculties })
    const log = { error: vi.fn() }
    const request = { params, log, server: { services: { faculty } } }
    const reply = { status: vi.fn().mockReturnThis(), send: vi.fn().mockReturnThis() }
    const invoke = () =>
      listFacultyController(
        request as unknown as Parameters<typeof listFacultyController>[0],
        reply as unknown as Parameters<typeof listFacultyController>[1],
      )

    return { faculty, invoke, listFaculties, reply, request }
  }

  it('lists the first 25 faculties and maps every item to its public fields', async () => {
    const { faculty, invoke, listFaculties, reply, request } = setup()
    listFaculties.mockResolvedValue({
      data: [
        {
          id: 'faculty-1',
          name: 'Engineering',
          description: 'Engineering programs',
          status: 'active',
          iconKey: 'engineering',
          colorKey: 'blue',
          subjectCount: 12,
          resourceCount: 48,
          code: 'ENG',
          institution: { id: 'institution-id' },
          createdBy: { id: 'user-id' },
          internalOnlyField: 'not returned',
        },
        {
          id: 'faculty-2',
          name: 'Science',
          description: '',
          status: 'pending_review',
          iconKey: 'science',
          colorKey: 'green',
          subjectCount: 6,
          resourceCount: 19,
        },
        {
          id: 'faculty-3',
          name: 'Arts',
          status: 'draft',
          iconKey: 'arts',
          colorKey: 'purple',
          subjectCount: 0,
          resourceCount: 0,
        },
      ],
      pagination: { page: 1, pageSize: 25, total: 3, totalPages: 1 },
    })

    await expect(invoke()).resolves.toBe(reply)
    expect(faculty).toHaveBeenCalledExactlyOnceWith(request.log)
    expect(listFaculties).toHaveBeenCalledExactlyOnceWith({
      param: request.params,
      queryString: { page: 1, pageSize: 25 },
    })
    expect(reply.status).toHaveBeenCalledExactlyOnceWith(200)
    expect(reply.send).toHaveBeenCalledExactlyOnceWith([
      {
        id: 'faculty-1',
        name: 'Engineering',
        description: 'Engineering programs',
        status: 'active',
        iconKey: 'engineering',
        colorKey: 'blue',
        subjectCount: 12,
        resourceCount: 48,
      },
      {
        id: 'faculty-2',
        name: 'Science',
        description: '',
        status: 'pending_review',
        iconKey: 'science',
        colorKey: 'green',
        subjectCount: 6,
        resourceCount: 19,
      },
      {
        id: 'faculty-3',
        name: 'Arts',
        status: 'draft',
        iconKey: 'arts',
        colorKey: 'purple',
        subjectCount: 0,
        resourceCount: 0,
      },
    ])
    expect(request.log.error).not.toHaveBeenCalled()
  })

  it('returns an empty array when the service finds no faculties', async () => {
    const { invoke, listFaculties, reply } = setup()
    listFaculties.mockResolvedValue({
      data: [],
      pagination: { page: 1, pageSize: 25, total: 0, totalPages: 0 },
    })

    await expect(invoke()).resolves.toBe(reply)
    expect(reply.status).toHaveBeenCalledExactlyOnceWith(200)
    expect(reply.send).toHaveBeenCalledExactlyOnceWith([])
  })

  it.each([{}, { institutionId: '' }])('rejects missing or empty institution IDs: %j', async (params) => {
    const { faculty, invoke, listFaculties, reply, request } = setup(params)

    await expect(invoke()).rejects.toMatchObject({ statusCode: 400, message: 'no params provided' })
    expect(faculty).toHaveBeenCalledExactlyOnceWith(request.log)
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
    const { invoke, listFaculties, reply } = setup()
    listFaculties.mockRejectedValue(error)

    await expect(invoke()).rejects.toBe(error)
    expect(reply.status).not.toHaveBeenCalled()
    expect(reply.send).not.toHaveBeenCalled()
  })
})
