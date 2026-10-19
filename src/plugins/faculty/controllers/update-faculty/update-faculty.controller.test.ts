import { createApp } from '@/app'
import { HttpClientError } from '@/lib/http/client/http-client'
import { updateFacultyController } from '@/plugins/faculty/controllers/update-faculty/update-faculty.controller'
import type { CrmType } from '@craftyverse/types'
import type { FastifyInstance, FastifyReply } from 'fastify'

const body = {
  facultyId: 'faculty-id',
  fields: { name: 'Faculty of Science' },
} satisfies CrmType.faculty.UpdateFacultyRequestSchema
type UpdateRequest = Parameters<typeof updateFacultyController>[0]

describe('updateFacultyController', () => {
  const setup = () => {
    const updateFaculty = vi.fn().mockResolvedValue({ id: 'updated-faculty-id', internalOnlyField: 'private' })
    const faculty = vi.fn().mockReturnValue({ updateFaculty })
    const log = { error: vi.fn() }
    const request = { body, log, server: { services: { faculty } } }
    const reply = { status: vi.fn().mockReturnThis(), send: vi.fn().mockReturnThis() }
    return { updateFaculty, faculty, log, request, reply }
  }

  it('forwards the body and returns only the updated faculty ID', async () => {
    const { updateFaculty, faculty, log, request, reply } = setup()

    await expect(
      updateFacultyController(request as unknown as UpdateRequest, reply as unknown as FastifyReply),
    ).resolves.toBe(reply)

    expect(faculty).toHaveBeenCalledExactlyOnceWith(log)
    expect(updateFaculty).toHaveBeenCalledExactlyOnceWith(body)
    expect(reply.status).toHaveBeenCalledExactlyOnceWith(200)
    expect(reply.send).toHaveBeenCalledExactlyOnceWith({ id: 'updated-faculty-id' })
    expect(log.error).not.toHaveBeenCalled()
  })

  it.each([undefined, { fields: body.fields }, { facultyId: '', fields: body.fields }])(
    'rejects missing request data: %j',
    async (missingBody) => {
      const { updateFaculty, faculty, log, request, reply } = setup()

      await expect(
        updateFacultyController(
          { ...request, body: missingBody } as unknown as UpdateRequest,
          reply as unknown as FastifyReply,
        ),
      ).rejects.toMatchObject({ statusCode: 400, message: 'not enough params' })

      expect(log.error).toHaveBeenCalledExactlyOnceWith({ message: 'not enough params' })
      expect(faculty).not.toHaveBeenCalled()
      expect(updateFaculty).not.toHaveBeenCalled()
      expect(reply.status).not.toHaveBeenCalled()
      expect(reply.send).not.toHaveBeenCalled()
    },
  )

  it.each([new Error('Service unavailable'), { reason: 'unexpected failure' }])(
    'propagates service failures unchanged: %s',
    async (failure) => {
      const { updateFaculty, request, reply } = setup()
      updateFaculty.mockRejectedValue(failure)

      await expect(
        updateFacultyController(request as unknown as UpdateRequest, reply as unknown as FastifyReply),
      ).rejects.toBe(failure)
      expect(updateFaculty).toHaveBeenCalledExactlyOnceWith(body)
      expect(reply.status).not.toHaveBeenCalled()
      expect(reply.send).not.toHaveBeenCalled()
    },
  )
})

describe('PATCH /faculty', () => {
  let app: FastifyInstance
  const updateFaculty = vi.fn()
  const faculty = vi.fn().mockReturnValue({ updateFaculty })
  const verifyAccessToken = vi.fn().mockResolvedValue({ sub: 'auth0|platform-admin' })
  const auth = vi.fn().mockReturnValue({ verifyAccessToken })
  const url = '/faculty'
  const headers = { cookie: 'access_token=valid-access-token' }

  beforeAll(async () => {
    app = await createApp({
      logger: false,
      services: { auth: auth as never, faculty: faculty as never },
    })
  })

  beforeEach(() => {
    vi.clearAllMocks()
    updateFaculty.mockReset()
  })
  afterAll(async () => app.close())

  it('allows a credentialed browser preflight for faculty updates', async () => {
    const origin = 'http://localhost:5173'
    const response = await app.inject({
      method: 'OPTIONS',
      url,
      headers: {
        origin,
        'access-control-request-method': 'PATCH',
        'access-control-request-headers': 'content-type',
      },
    })

    expect(response.statusCode).toBe(204)
    expect(response.headers['access-control-allow-origin']).toBe(origin)
    expect(response.headers['access-control-allow-credentials']).toBe('true')
    expect(String(response.headers['access-control-allow-methods']).split(/,\s*/)).toContain('PATCH')
    expect(response.headers['access-control-allow-headers']).toBe('content-type')
    expect(updateFaculty).not.toHaveBeenCalled()
  })

  it('accepts a partial update and returns the public response', async () => {
    updateFaculty.mockResolvedValue({ id: body.facultyId, name: body.fields.name, internalOnlyField: 'private' })

    const response = await app.inject({ method: 'PATCH', url, headers, payload: body })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ id: body.facultyId })
    expect(verifyAccessToken).toHaveBeenCalledExactlyOnceWith('valid-access-token')
    expect(updateFaculty).toHaveBeenCalledExactlyOnceWith(body)
  })

  it('rejects unauthenticated requests before resolving the service', async () => {
    const response = await app.inject({ method: 'PATCH', url, payload: body })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ code: 'UNAUTHORIZED', message: 'Authentication required' })
    expect(faculty).not.toHaveBeenCalled()
    expect(updateFaculty).not.toHaveBeenCalled()
  })

  it.each([
    {},
    { facultyId: body.facultyId },
    { facultyId: body.facultyId, fields: {} },
    { facultyId: body.facultyId, fields: { status: 'invalid-status' } },
    { facultyId: body.facultyId, fields: { name: { invalid: true } } },
  ])('rejects invalid update data %j before resolving the service', async (payload) => {
    const response = await app.inject({ method: 'PATCH', url, headers, payload })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(faculty).not.toHaveBeenCalled()
    expect(updateFaculty).not.toHaveBeenCalled()
  })

  it('rejects a missing body before resolving the service', async () => {
    const response = await app.inject({ method: 'PATCH', url, headers })

    expect(response.statusCode).toBe(400)
    expect(faculty).not.toHaveBeenCalled()
    expect(updateFaculty).not.toHaveBeenCalled()
  })

  it.each([
    { status: 404, code: 'FACULTY_NOT_FOUND', message: 'Faculty not found' },
    { status: 409, code: 'FACULTY_CODE_CONFLICT', message: 'Faculty code already exists' },
  ])('preserves upstream $status domain errors', async ({ status, code, message }) => {
    updateFaculty.mockRejectedValue(
      new HttpClientError({
        cause: new Error(message),
        data: { code, message },
        message: 'Core API request failed',
        status,
      }),
    )

    const response = await app.inject({ method: 'PATCH', url, headers, payload: body })

    expect(response.statusCode).toBe(status)
    expect(response.json()).toEqual({ code, message })
    expect(updateFaculty).toHaveBeenCalledExactlyOnceWith(body)
  })

  it('returns a generic error for unexpected service failures', async () => {
    updateFaculty.mockRejectedValue(new Error('Private database details'))

    const response = await app.inject({ method: 'PATCH', url, headers, payload: body })

    expect(response.statusCode).toBe(500)
    expect(response.json()).toEqual({ code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' })
  })
})
