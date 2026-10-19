import cookie from '@fastify/cookie'
import Fastify from 'fastify'
import createError from 'http-errors'
import { registerAccessTokenHook } from '@/plugins/auth/hooks/require-access-token'

describe('access token hook', () => {
  it.each([
    [new Error('invalid signature'), 401],
    [createError.ServiceUnavailable('Authentication is temporarily unavailable. Please try again.'), 503],
  ])('returns the appropriate status for verification failure %#', async (error, status) => {
    const server = Fastify()
    const verifyAccessToken = vi.fn().mockRejectedValue(error)
    server.decorate('services', { auth: () => ({ verifyAccessToken }) } as never)
    await server.register(cookie)
    registerAccessTokenHook(server)
    server.get('/protected', async () => ({ ok: true }))
    try {
      const response = await server.inject({ url: '/protected', headers: { cookie: 'access_token=test' } })
      expect(response.statusCode).toBe(status)
      expect(verifyAccessToken).toHaveBeenCalledWith('test')
    } finally {
      await server.close()
    }
  })
})
