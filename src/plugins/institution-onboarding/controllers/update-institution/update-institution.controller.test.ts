import { createApp } from '@/app'
import { HttpClientError } from '@/lib/http/client/http-client'
import { updateInstitutionController } from '@/plugins/institution-onboarding/controllers/update-institution/update-institution.controller'
import type { CrmType } from '@craftyverse/types'
import type { FastifyInstance, FastifyReply } from 'fastify'

const body = { name: 'Updated University' } satisfies CrmType.institutionOnboarding.UpdateInstitutionRequest
const params = { institutionId: 'institution-id' } satisfies CrmType.institutionOnboarding.UpdateInstitutionParam
type UpdateRequest = Parameters<typeof updateInstitutionController>[0]

describe('updateInstitutionController', () => {
  const setup = () => {
    const updateInstitution = vi.fn().mockResolvedValue({ id: 'updated-institution-id', internalOnlyField: 'private' })
    const institutionOnboarding = vi.fn().mockReturnValue({ updateInstitution })
    const log = { error: vi.fn() }
    const request = { body, params, log, server: { services: { institutionOnboarding } } }
    const reply = { status: vi.fn().mockReturnThis(), send: vi.fn().mockReturnThis() }
    return { updateInstitution, institutionOnboarding, log, request, reply }
  }

  it('forwards the parameters and body and returns only the updated institution ID', async () => {
    const { updateInstitution, institutionOnboarding, log, request, reply } = setup()

    await expect(
      updateInstitutionController(request as unknown as UpdateRequest, reply as unknown as FastifyReply),
    ).resolves.toBe(reply)

    expect(institutionOnboarding).toHaveBeenCalledExactlyOnceWith(log)
    expect(updateInstitution).toHaveBeenCalledExactlyOnceWith({ param: params, body })
    expect(reply.status).toHaveBeenCalledExactlyOnceWith(200)
    expect(reply.send).toHaveBeenCalledExactlyOnceWith({ id: 'updated-institution-id' })
    expect(log.error).not.toHaveBeenCalled()
  })

  it.each([
    { body: undefined, params },
    { body, params: undefined },
    { body: undefined, params: undefined },
  ])('rejects missing request data: %j', async (missingData) => {
    const { updateInstitution, institutionOnboarding, log, request, reply } = setup()

    await expect(
      updateInstitutionController(
        { ...request, ...missingData } as unknown as UpdateRequest,
        reply as unknown as FastifyReply,
      ),
    ).rejects.toMatchObject({ statusCode: 400, message: 'not enough params' })

    expect(log.error).toHaveBeenCalledExactlyOnceWith({ message: 'not enough params' })
    expect(institutionOnboarding).not.toHaveBeenCalled()
    expect(updateInstitution).not.toHaveBeenCalled()
    expect(reply.status).not.toHaveBeenCalled()
    expect(reply.send).not.toHaveBeenCalled()
  })

  it.each([new Error('Service unavailable'), { reason: 'unexpected failure' }])(
    'propagates service failures unchanged: %s',
    async (failure) => {
      const { updateInstitution, request, reply } = setup()
      updateInstitution.mockRejectedValue(failure)

      await expect(
        updateInstitutionController(request as unknown as UpdateRequest, reply as unknown as FastifyReply),
      ).rejects.toBe(failure)
      expect(updateInstitution).toHaveBeenCalledExactlyOnceWith({ param: params, body })
      expect(reply.status).not.toHaveBeenCalled()
      expect(reply.send).not.toHaveBeenCalled()
    },
  )
})

describe('PATCH /institution-onboarding/institution/:institutionId', () => {
  let app: FastifyInstance
  const updateInstitution = vi.fn()
  const institutionOnboarding = vi.fn().mockReturnValue({ updateInstitution })
  const verifyAccessToken = vi.fn().mockResolvedValue({ sub: 'auth0|platform-admin' })
  const auth = vi.fn().mockReturnValue({ verifyAccessToken })
  const url = '/institution-onboarding/institution/institution-id'
  const headers = { cookie: 'access_token=valid-access-token' }

  beforeAll(async () => {
    app = await createApp({
      logger: false,
      services: { auth: auth as never, institutionOnboarding: institutionOnboarding as never },
    })
  })

  beforeEach(() => {
    vi.clearAllMocks()
    updateInstitution.mockReset()
  })
  afterAll(async () => app.close())

  it('allows a credentialed browser preflight for institution activation', async () => {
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
    expect(updateInstitution).not.toHaveBeenCalled()
  })

  it('accepts a partial update and returns the public response', async () => {
    updateInstitution.mockResolvedValue({ id: params.institutionId, name: body.name, internalOnlyField: 'private' })

    const response = await app.inject({ method: 'PATCH', url, headers, payload: body })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ id: params.institutionId })
    expect(verifyAccessToken).toHaveBeenCalledExactlyOnceWith('valid-access-token')
    expect(updateInstitution).toHaveBeenCalledExactlyOnceWith({ param: params, body })
  })

  it('rejects unauthenticated requests before resolving the service', async () => {
    const response = await app.inject({ method: 'PATCH', url, payload: body })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ code: 'UNAUTHORIZED', message: 'Authentication required' })
    expect(institutionOnboarding).not.toHaveBeenCalled()
    expect(updateInstitution).not.toHaveBeenCalled()
  })

  it.each([{}, { status: 'invalid-status' }, { name: { invalid: true } }])(
    'rejects invalid update data %j before resolving the service',
    async (payload) => {
      const response = await app.inject({ method: 'PATCH', url, headers, payload })

      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ code: 'VALIDATION_ERROR' })
      expect(institutionOnboarding).not.toHaveBeenCalled()
      expect(updateInstitution).not.toHaveBeenCalled()
    },
  )

  it('rejects a missing body before resolving the service', async () => {
    const response = await app.inject({ method: 'PATCH', url, headers })

    expect(response.statusCode).toBe(400)
    expect(institutionOnboarding).not.toHaveBeenCalled()
    expect(updateInstitution).not.toHaveBeenCalled()
  })

  it.each([
    { status: 404, code: 'INSTITUTION_NOT_FOUND', message: 'Institution not found' },
    { status: 409, code: 'INSTITUTION_DOMAIN_CONFLICT', message: 'An institution already uses this domain' },
  ])('preserves upstream $status domain errors', async ({ status, code, message }) => {
    updateInstitution.mockRejectedValue(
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
    expect(updateInstitution).toHaveBeenCalledExactlyOnceWith({ param: params, body })
  })

  it('returns a generic error for unexpected service failures', async () => {
    updateInstitution.mockRejectedValue(new Error('Private database details'))

    const response = await app.inject({ method: 'PATCH', url, headers, payload: body })

    expect(response.statusCode).toBe(500)
    expect(response.json()).toEqual({ code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' })
  })
})
