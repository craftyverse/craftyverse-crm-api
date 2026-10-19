import { createApp } from '@/app'
import { HttpClientError } from '@/lib/http/client/http-client'
import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CommonTypes, CrmType } from '@craftyverse/types'
import { Value } from '@sinclair/typebox/value'
import type { FastifyInstance } from 'fastify'
import { LoginRouteOptions, LoginSchema } from '@/plugins/auth/controllers/login/login.controller'

const user = {
  id: 'user-id',
  auth0UserId: 'auth0|123',
  email: 'admin@test.io',
  firstName: 'Admin',
  lastName: 'User',
  status: 'verified' as const,
  otpHash: null,
  otpHashExpiration: null,
  otpAttempts: 0,
  otpLastSentAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null,
  role: 'platform-admin' as const,
}

describe('LoginSchema', () => {
  it('defines the CRM login route schema', () => {
    expect(LoginSchema).toEqual({
      description: 'Login user',
      tags: ['auth'],
      body: CrmType.auth.LoginRequestSchema,
      response: {
        ...ApiErrorResponseSchemas,
        200: CrmType.auth.LoginReplySchema,
      },
    })
  })

  it('allows unauthenticated access', () => {
    expect(LoginRouteOptions.config.requiresAccessToken).toBe(false)
  })
})

describe('POST /auth/login', () => {
  let app: FastifyInstance
  const login = vi.fn()
  const verifyAccessToken = vi.fn()
  const auth = vi.fn().mockReturnValue({ login, verifyAccessToken })

  beforeAll(async () => {
    app = await createApp({
      logger: false,
      services: { auth: auth as never },
    })
  })

  beforeEach(() => vi.clearAllMocks())
  afterAll(async () => app.close())

  it('returns the CRM user and sets an HTTP-only access-token cookie', async () => {
    login.mockResolvedValue({
      accessToken: 'access-token',
      idToken: 'id-token',
      refreshToken: 'refresh-token',
      user,
    })
    verifyAccessToken.mockResolvedValue({ exp: Math.floor(Date.now() / 1000) + 300, sub: 'auth0|123' })

    const response = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'admin@test.io', password: 'test-password' },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      accessToken: 'access-token',
      idToken: 'id-token',
      refreshToken: 'refresh-token',
      user: {
        id: 'user-id',
        email: 'admin@test.io',
        firstName: 'Admin',
        lastName: 'User',
        status: 'verified',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        role: 'platform-admin',
      },
    })
    expect(login).toHaveBeenCalledWith({ email: 'admin@test.io', password: 'test-password' })
    expect(verifyAccessToken).toHaveBeenCalledWith('access-token')
    expect(response.headers['set-cookie']).toContain('access_token=access-token')
    expect(response.headers['set-cookie']).toContain('Max-Age=')
    expect(response.headers['set-cookie']).toContain('HttpOnly')
  })

  it('sets a session cookie when the access token has no expiry claim', async () => {
    login.mockResolvedValue({ accessToken: 'access-token', user })
    verifyAccessToken.mockResolvedValue({ sub: 'auth0|123' })

    const response = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'admin@test.io', password: 'test-password' },
    })

    expect(response.statusCode).toBe(200)
    expect(response.headers['set-cookie']).toContain('access_token=access-token')
    expect(response.headers['set-cookie']).not.toContain('Max-Age')
  })

  it('rejects users who are not platform administrators', async () => {
    login.mockResolvedValue({
      accessToken: 'access-token',
      user: { ...user, role: 'teacher' },
    })

    const response = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'teacher@test.io', password: 'test-password' },
    })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ code: 'UNAUTHORIZED', message: 'you are not authorised to login' })
    expect(verifyAccessToken).not.toHaveBeenCalled()
    expect(response.headers['set-cookie']).toBeUndefined()
  })

  it('returns a bad request when the Core API does not issue an access token', async () => {
    login.mockResolvedValue({ idToken: 'id-token', user })

    const response = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'admin@test.io', password: 'test-password' },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ code: 'BAD_REQUEST', message: 'access token was not issued' })
    expect(verifyAccessToken).not.toHaveBeenCalled()
    expect(response.headers['set-cookie']).toBeUndefined()
  })

  it.each([
    [401, 'INVALID_PASSWORD', 'Incorrect password'],
    [404, 'USER_NOT_FOUND', 'No user found'],
  ])('preserves an upstream login failure with status %i', async (status, code, message) => {
    login.mockRejectedValue(
      new HttpClientError({
        cause: new Error('Core API rejected login'),
        data: { code, message },
        message: 'Core API rejected login',
        status,
      }),
    )

    const response = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'unknown@test.io', password: 'test-password' },
    })

    expect(response.statusCode).toBe(status)
    expect(response.json()).toEqual({
      code,
      message,
    })
    expect(Value.Check(CommonTypes.ApiErrorSchema, response.json())).toBe(true)
  })

  it('rejects invalid request bodies before calling the auth service', async () => {
    const response = await app.inject({ method: 'POST', url: '/auth/login', payload: {} })

    expect(response.statusCode).toBe(400)
    expect(auth).not.toHaveBeenCalled()
    expect(login).not.toHaveBeenCalled()
  })
})
