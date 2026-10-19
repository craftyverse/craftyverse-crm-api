import { createApp } from '@/app'
import { HttpClientError } from '@/lib/http/client/http-client'
import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyInstance, FastifyReply } from 'fastify'
import {
  retrieveFacultyController,
  RetrieveFacultyRouteOptions,
  RetrieveFacultySchema,
} from '@/plugins/faculty/controllers/retrieve-faculty/retrieve-faculty.controller'

const facultyResponse = {
  id: 'faculty-id',
  institution: { id: 'institution-id', internalOnlyField: 'private' },
  createdBy: { id: 'user-id', otpHash: 'private' },
  name: 'Faculty of Engineering',
  code: 'ENG',
  type: 'faculty',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  deletedAt: null,
  internalOnlyField: 'private',
}

const publicResponse = {
  id: 'faculty-id',
  institutionId: 'institution-id',
  createdById: 'user-id',
  name: 'Faculty of Engineering',
  type: 'faculty',
  status: 'active',
  createdAt: facultyResponse.createdAt,
  updatedAt: facultyResponse.updatedAt,
} satisfies CrmType.faculty.RetrieveFacultyReply

const optionalFields = [
  {},
  { description: '', iconKey: '', colorKey: '' },
  {
    description: 'Engineering programs',
    iconKey: 'engineering',
    colorKey: 'blue',
    deletedAt: '2026-01-03T00:00:00.000Z',
  },
]

const notFoundError = new HttpClientError({
  cause: new Error('Faculty not found'),
  data: { code: 'FACULTY_NOT_FOUND', message: 'Faculty not found' },
  message: 'Core API request failed',
  status: 404,
})

describe('RetrieveFacultySchema', () => {
  it('defines the retrieve response schema and requires authentication', () => {
    expect(RetrieveFacultySchema).toEqual({
      description: 'Retrieve a single faculty',
      tags: ['faculty'],
      params: CrmType.faculty.RetrieveFacultyParamSchema,
      response: {
        ...ApiErrorResponseSchemas,
        200: CrmType.faculty.RetrieveFacultyReplySchema,
      },
    })
    expect(RetrieveFacultyRouteOptions).toEqual({
      config: { requiresAccessToken: true },
      schema: RetrieveFacultySchema,
    })
  })
})

describe('retrieveFacultyController', () => {
  const setup = (params: Record<string, string> = { facultyId: 'faculty-id' }) => {
    const retrieveFaculty = vi.fn().mockResolvedValue(facultyResponse)
    const faculty = vi.fn().mockReturnValue({ retrieveFaculty })
    const log = { error: vi.fn() }
    const request = { params, log, server: { services: { faculty } } }
    const reply = { status: vi.fn().mockReturnThis(), send: vi.fn().mockReturnThis() }
    const invoke = () =>
      retrieveFacultyController(
        request as unknown as Parameters<typeof retrieveFacultyController>[0],
        reply as unknown as FastifyReply,
      )
    return { retrieveFaculty, faculty, log, reply, invoke }
  }

  it.each(optionalFields)('returns public faculty fields with optional fields %j', async (fields) => {
    const { retrieveFaculty, faculty, log, reply, invoke } = setup()
    retrieveFaculty.mockResolvedValue({ ...facultyResponse, ...fields })

    await expect(invoke()).resolves.toBe(reply)

    expect(faculty).toHaveBeenCalledExactlyOnceWith(log)
    expect(retrieveFaculty).toHaveBeenCalledExactlyOnceWith({ facultyId: 'faculty-id' })
    expect(reply.status).toHaveBeenCalledExactlyOnceWith(200)
    expect(reply.send).toHaveBeenCalledExactlyOnceWith({ ...publicResponse, ...fields })
    expect(log.error).not.toHaveBeenCalled()
  })

  it.each([{}, { facultyId: '' }])('rejects missing or empty faculty IDs: %j', async (params) => {
    const { retrieveFaculty, log, reply, invoke } = setup(params)

    await expect(invoke()).rejects.toMatchObject({ statusCode: 400, message: 'No facultyId provided' })

    expect(log.error).toHaveBeenCalledExactlyOnceWith({ message: 'No facultyId provided' })
    expect(retrieveFaculty).not.toHaveBeenCalled()
    expect(reply.status).not.toHaveBeenCalled()
    expect(reply.send).not.toHaveBeenCalled()
  })

  it.each([notFoundError, new Error('Connection failed'), { reason: 'unexpected failure' }])(
    'propagates service failures unchanged: %s',
    async (error) => {
      const { retrieveFaculty, reply, invoke } = setup()
      retrieveFaculty.mockRejectedValue(error)

      await expect(invoke()).rejects.toBe(error)

      expect(retrieveFaculty).toHaveBeenCalledExactlyOnceWith({ facultyId: 'faculty-id' })
      expect(reply.status).not.toHaveBeenCalled()
      expect(reply.send).not.toHaveBeenCalled()
    },
  )
})

describe('GET /faculty/:facultyId', () => {
  let app: FastifyInstance
  const retrieveFaculty = vi.fn()
  const faculty = vi.fn().mockReturnValue({ retrieveFaculty })
  const verifyAccessToken = vi.fn()
  const auth = vi.fn().mockReturnValue({ verifyAccessToken })
  const url = '/faculty/faculty-id'
  const headers = { cookie: 'access_token=valid-access-token' }

  beforeAll(async () => {
    app = await createApp({
      logger: false,
      services: { auth: auth as never, faculty: faculty as never },
    })
  })

  beforeEach(() => {
    vi.clearAllMocks()
    retrieveFaculty.mockReset().mockResolvedValue(facultyResponse)
    verifyAccessToken.mockReset().mockResolvedValue({ sub: 'auth0|platform-admin' })
  })

  afterAll(async () => app.close())

  it.each(optionalFields)('serializes the full retrieve response with optional fields %j', async (fields) => {
    retrieveFaculty.mockResolvedValue({ ...facultyResponse, ...fields })

    const response = await app.inject({ method: 'GET', url, headers })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ ...publicResponse, ...fields })
    expect(verifyAccessToken).toHaveBeenCalledExactlyOnceWith('valid-access-token')
    expect(retrieveFaculty).toHaveBeenCalledExactlyOnceWith({ facultyId: 'faculty-id' })
  })

  it('forwards the decoded faculty path parameter to the service', async () => {
    const facultyId = 'faculty/a b?c#d%é'

    const response = await app.inject({ method: 'GET', url: `/faculty/${encodeURIComponent(facultyId)}`, headers })

    expect(response.statusCode).toBe(200)
    expect(retrieveFaculty).toHaveBeenCalledExactlyOnceWith({ facultyId })
  })

  it('rejects unauthenticated requests before resolving the faculty service', async () => {
    const response = await app.inject({ method: 'GET', url })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ code: 'UNAUTHORIZED', message: 'Authentication required' })
    expect(faculty).not.toHaveBeenCalled()
    expect(retrieveFaculty).not.toHaveBeenCalled()
  })

  it('rejects invalid access tokens before resolving the faculty service', async () => {
    verifyAccessToken.mockRejectedValue(new Error('Invalid token'))

    const response = await app.inject({ method: 'GET', url, headers })

    expect(response.statusCode).toBe(401)
    expect(faculty).not.toHaveBeenCalled()
    expect(retrieveFaculty).not.toHaveBeenCalled()
  })

  it('preserves upstream faculty-not-found errors', async () => {
    retrieveFaculty.mockRejectedValue(notFoundError)

    const response = await app.inject({ method: 'GET', url, headers })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ code: 'FACULTY_NOT_FOUND', message: 'Faculty not found' })
    expect(retrieveFaculty).toHaveBeenCalledExactlyOnceWith({ facultyId: 'faculty-id' })
  })

  it('returns a generic error for unexpected service failures', async () => {
    retrieveFaculty.mockRejectedValue(new Error('Private database details'))

    const response = await app.inject({ method: 'GET', url, headers })

    expect(response.statusCode).toBe(500)
    expect(response.json()).toEqual({ code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' })
  })
})
