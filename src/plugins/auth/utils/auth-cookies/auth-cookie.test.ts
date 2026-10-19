import { config } from '@/config/env'
import type { FastifyReply } from 'fastify'
import {
  clearAccessTokenCookie,
  getAccessTokenCookieName,
  setAccessTokenCookie,
} from '@/plugins/auth/utils/auth-cookies/auth-cookie'

const createReply = () => ({ clearCookie: vi.fn(), setCookie: vi.fn() }) as unknown as FastifyReply

describe('auth cookie utilities', () => {
  const originalEnvironmentName = config.env.name

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
  })

  afterEach(() => {
    config.env.name = originalEnvironmentName
    vi.useRealTimers()
  })

  it('sets a local HTTP-only cookie with the token expiry as max age', () => {
    const reply = createReply()
    const nowInSeconds = Math.floor(Date.now() / 1000)

    setAccessTokenCookie(reply, { accessToken: 'access-token', expiresAt: nowInSeconds + 300 })

    expect(reply.setCookie).toHaveBeenCalledWith('access_token', 'access-token', {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
      maxAge: 300,
    })
  })

  it('uses secure cookies outside the local environment', () => {
    config.env.name = 'production'
    const reply = createReply()

    setAccessTokenCookie(reply, { accessToken: 'access-token' })

    expect(reply.setCookie).toHaveBeenCalledWith(
      'access_token',
      'access-token',
      expect.objectContaining({ secure: true }),
    )
  })

  it('clears the cookie with matching options', () => {
    const reply = createReply()
    clearAccessTokenCookie(reply)
    expect(reply.clearCookie).toHaveBeenCalledWith('access_token', {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
    })
  })

  it('exposes the access-token cookie name', () => {
    expect(getAccessTokenCookieName()).toBe('access_token')
  })
})
