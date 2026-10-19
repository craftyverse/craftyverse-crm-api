import { createApp } from '@/app'
import { HttpClientError } from '@/lib/http/client/http-client'
import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import {
  CreateInstitutionRouteOptions,
  CreateInstitutionSchema,
} from '@/plugins/institution-onboarding/controllers/create-institution/create-institution.controller'
import { CommonTypes, CrmType } from '@craftyverse/types'
import { Value } from '@sinclair/typebox/value'
import type { FastifyInstance } from 'fastify'
import createHttpError from 'http-errors'

const requestBody = {
  name: 'Craftyverse University',
  type: 'university' as const,
  location: {
    city: 'Sydney',
    state: 'NSW',
    country: 'Australia',
    timezone: 'Australia/Sydney',
  },
  website: 'https://craftyverse.test',
  status: 'active',
}

describe('CreateInstitutionSchema', () => {
  it('defines the create-institution route schema', () => {
    expect(CreateInstitutionSchema).toEqual({
      description: 'Create an institution',
      tags: ['institution-onboarding'],
      body: CrmType.institutionOnboarding.CreateInstitutionRequestSchema,
      response: {
        ...ApiErrorResponseSchemas,
        200: CrmType.institutionOnboarding.CreateInstitutionResponseSchema,
      },
    })
  })

  it('requires an authenticated request', () => {
    expect(CreateInstitutionRouteOptions.config.requiresAccessToken).toBe(true)
  })
})

describe('POST /institution-onboarding', () => {
  let app: FastifyInstance
  const createInstitution = vi.fn()
  const institutionOnboarding = vi.fn().mockReturnValue({ createInstitution })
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

  it('creates an institution and returns its public response', async () => {
    createInstitution.mockResolvedValue({
      id: 'institution-id',
      name: 'Craftyverse University',
      internalOnlyField: 'not returned',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/institution-onboarding',
      headers: { cookie: 'access_token=valid-access-token' },
      payload: requestBody,
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      id: 'institution-id',
      name: 'Craftyverse University',
    })
    expect(verifyAccessToken).toHaveBeenCalledWith('valid-access-token')
    expect(institutionOnboarding).toHaveBeenCalledOnce()
    expect(institutionOnboarding).toHaveBeenCalledWith(expect.anything())
    expect(createInstitution).toHaveBeenCalledOnce()
    expect(createInstitution).toHaveBeenCalledWith(requestBody)
  })

  it('rejects an unauthenticated request before resolving the institution onboarding service', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/institution-onboarding',
      payload: requestBody,
    })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ code: 'UNAUTHORIZED', message: 'Authentication required' })
    expect(institutionOnboarding).not.toHaveBeenCalled()
    expect(createInstitution).not.toHaveBeenCalled()
  })

  it('rejects an invalid request body before resolving the institution onboarding service', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/institution-onboarding',
      headers: { cookie: 'access_token=valid-access-token' },
      payload: {},
    })

    expect(response.statusCode).toBe(400)
    expect(institutionOnboarding).not.toHaveBeenCalled()
    expect(createInstitution).not.toHaveBeenCalled()
  })

  it('propagates upstream domain errors through the shared error handler', async () => {
    createInstitution.mockRejectedValue(
      new HttpClientError({
        cause: createHttpError.Conflict('The institution already exists'),
        data: {
          code: 'INSTITUTION_DOMAIN_CONFLICT',
          message: 'The institution already exists',
        },
        message: 'Core API request failed',
        status: 409,
      }),
    )

    const response = await app.inject({
      method: 'POST',
      url: '/institution-onboarding',
      headers: { cookie: 'access_token=valid-access-token' },
      payload: requestBody,
    })

    expect(response.statusCode).toBe(409)
    expect(response.json()).toEqual({
      code: 'INSTITUTION_DOMAIN_CONFLICT',
      message: 'The institution already exists',
    })
    expect(Value.Check(CommonTypes.ApiErrorSchema, response.json())).toBe(true)
    expect(createInstitution).toHaveBeenCalledWith(requestBody)
  })
})
