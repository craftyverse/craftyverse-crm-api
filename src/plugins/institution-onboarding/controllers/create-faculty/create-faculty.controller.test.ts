import { createApp } from '@/app'
import { HttpClientError } from '@/lib/http/client/http-client'
import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CommonTypes, CrmType } from '@craftyverse/types'
import { Value } from '@sinclair/typebox/value'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'
import { createFacultyController, CreateFacultyRouteOptions, CreateFacultySchema } from './create-faculty.controller'

const requestBody = {
  institutionId: 'institution-id',
  createdById: 'user-id',
  name: 'Faculty of Engineering',
  code: 'ENG',
  description: 'Engineering programs',
} satisfies CrmType.institutionOnboarding.CreateFacultyRequest

describe('CreateFacultySchema', () => {
  it('defines the create-faculty route schema', () => {
    expect(CreateFacultySchema).toEqual({
      description: 'Create an faculty for a particular institution',
      tags: ['institution-onboarding'],
      body: CrmType.institutionOnboarding.CreateFacultyRequestSchema,
      response: {
        ...ApiErrorResponseSchemas,
        200: CrmType.institutionOnboarding.CreateFacultyReplySchema,
      },
    })
  })

  it('requires an authenticated request', () => {
    expect(CreateFacultyRouteOptions.config.requiresAccessToken).toBe(true)
  })
})

describe('POST /institution-onboarding/create-faculty', () => {
  let app: FastifyInstance
  const createFaculty = vi.fn()
  const institutionOnboarding = vi.fn().mockReturnValue({ createFaculty })
  const verifyAccessToken = vi.fn().mockResolvedValue({ sub: 'auth0|platform-admin' })
  const auth = vi.fn().mockReturnValue({ verifyAccessToken })

  beforeAll(async () => {
    app = await createApp({
      logger: false,
      services: {
        auth: auth as never,
        institutionOnboarding: institutionOnboarding as never,
      },
    })
  })

  beforeEach(() => vi.clearAllMocks())
  afterAll(async () => app.close())

  it.each(['Engineering programs', '', undefined, null])(
    'creates a faculty and maps its public response with description %j',
    async (description) => {
      const requiredBody: CrmType.institutionOnboarding.CreateFacultyRequest = { ...requestBody }
      delete requiredBody.description
      const payload = description == null ? requiredBody : { ...requiredBody, description }
      createFaculty.mockResolvedValue({
        ...requiredBody,
        type: 'faculty',
        status: 'pending_review',
        id: 'faculty-id',
        institution: { id: 'institution-id', name: 'Craftyverse University' },
        description,
        internalOnlyField: 'not returned',
      })

      const response = await app.inject({
        method: 'POST',
        url: '/institution-onboarding/create-faculty',
        headers: { cookie: 'access_token=valid-access-token' },
        payload,
      })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toEqual({
        id: 'faculty-id',
        institutionId: 'institution-id',
        name: requestBody.name,
        code: requestBody.code,
        type: 'faculty',
        status: 'pending_review',
        ...(description != null ? { description } : {}),
      })
      expect(verifyAccessToken).toHaveBeenCalledWith('valid-access-token')
      expect(institutionOnboarding).toHaveBeenCalledOnce()
      expect(institutionOnboarding).toHaveBeenCalledWith(expect.anything())
      expect(createFaculty).toHaveBeenCalledOnce()
      expect(createFaculty).toHaveBeenCalledWith({ ...payload, type: 'faculty', status: 'pending_review' })
    },
  )

  it('rejects an unauthenticated request before resolving the institution onboarding service', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/institution-onboarding/create-faculty',
      payload: requestBody,
    })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ code: 'UNAUTHORIZED', message: 'Authentication required' })
    expect(institutionOnboarding).not.toHaveBeenCalled()
    expect(createFaculty).not.toHaveBeenCalled()
  })

  it.each(['institutionId', 'createdById', 'name', 'code'] as const)(
    'rejects a request missing %s before resolving the institution onboarding service',
    async (field) => {
      const payload: Partial<typeof requestBody> = { ...requestBody }
      delete payload[field]
      const response = await app.inject({
        method: 'POST',
        url: '/institution-onboarding/create-faculty',
        headers: { cookie: 'access_token=valid-access-token' },
        payload,
      })

      expect(response.statusCode).toBe(400)
      expect(institutionOnboarding).not.toHaveBeenCalled()
      expect(createFaculty).not.toHaveBeenCalled()
    },
  )

  it('propagates upstream domain errors through the shared error handler', async () => {
    createFaculty.mockRejectedValue(
      new HttpClientError({
        cause: createHttpError.Conflict('The faculty already exists'),
        data: {
          code: 'FACULTY_CODE_CONFLICT',
          message: 'The faculty already exists',
        },
        message: 'Core API request failed',
        status: 409,
      }),
    )

    const response = await app.inject({
      method: 'POST',
      url: '/institution-onboarding/create-faculty',
      headers: { cookie: 'access_token=valid-access-token' },
      payload: requestBody,
    })

    expect(response.statusCode).toBe(409)
    expect(response.json()).toEqual({
      code: 'FACULTY_CODE_CONFLICT',
      message: 'The faculty already exists',
    })
    expect(Value.Check(CommonTypes.ApiErrorSchema, response.json())).toBe(true)
    expect(createFaculty).toHaveBeenCalledWith({ ...requestBody, type: 'faculty', status: 'pending_review' })
  })
})

describe('createFacultyController', () => {
  it.each(['Engineering programs', '', undefined, null])(
    'maps the service response with description %j',
    async (description) => {
      const createFaculty = vi.fn().mockResolvedValue({
        ...requestBody,
        type: 'faculty',
        status: 'pending_review',
        id: 'faculty-id',
        institution: { id: requestBody.institutionId },
        description,
      })
      const institutionOnboarding = vi.fn().mockReturnValue({ createFaculty })
      const log = { info: vi.fn() }
      const request = { body: requestBody, log, server: { services: { institutionOnboarding } } }
      const reply = { status: vi.fn().mockReturnThis(), send: vi.fn().mockReturnThis() }

      await expect(
        createFacultyController(
          request as unknown as FastifyRequest<{
            Body: CrmType.institutionOnboarding.CreateFacultyRequest
            Reply: CrmType.institutionOnboarding.CreateFacultyReply
          }>,
          reply as unknown as FastifyReply,
        ),
      ).resolves.toBe(reply)
      expect(institutionOnboarding).toHaveBeenCalledWith(log)
      expect(createFaculty).toHaveBeenCalledWith({ ...requestBody, type: 'faculty', status: 'pending_review' })
      expect(reply.status).toHaveBeenCalledWith(200)
      expect(reply.send).toHaveBeenCalledWith({
        id: 'faculty-id',
        institutionId: requestBody.institutionId,
        name: requestBody.name,
        code: requestBody.code,
        type: 'faculty',
        status: 'pending_review',
        ...(description != null ? { description } : {}),
      })
    },
  )
})
