import { createHttpClient } from '@/lib/http/client/http-client'
import nock from 'nock'
import { createAuthService } from './auth.service'

describe('createAuthService', () => {
  afterEach(() => nock.cleanAll())

  it('forwards login credentials to the Core API and returns its response', async () => {
    const response = {
      accessToken: 'access-token',
      idToken: 'id-token',
      refreshToken: 'refresh-token',
      user: {
        id: 'user-id',
        auth0UserId: 'auth0|123',
        email: 'admin@test.io',
        firstName: 'Admin',
        lastName: 'User',
        status: 'verified',
        otpHash: null,
        otpHashExpiration: null,
        otpAttempts: 0,
        otpLastSentAt: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        deletedAt: null,
        role: 'platform-admin',
      },
    }
    const upstream = nock('https://core-api.test')
      .post('/auth/login', { email: 'admin@test.io', password: 'test-password' })
      .reply(200, response)
    const service = createAuthService(
      { warn: vi.fn() } as never,
      createHttpClient({ baseURL: 'https://core-api.test' }),
    )

    await expect(service.login({ email: 'admin@test.io', password: 'test-password' })).resolves.toEqual(response)
    expect(upstream.isDone()).toBe(true)
  })
})
