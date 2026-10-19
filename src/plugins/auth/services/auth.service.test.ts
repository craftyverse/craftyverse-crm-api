import { createHttpClient } from '@/lib/http/client/http-client'
import type { CurrentActiveUserDto } from '@/plugins/auth/dto/current-active-user'
import { createAuthService } from '@/plugins/auth/services/auth.service'
import nock from 'nock'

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

  describe('retrieveCurrentActiveUser', () => {
    it('retrieves the user by Auth0 ID and returns the current-user DTO', async () => {
      const upstreamUser = {
        id: 'user-id',
        auth0UserId: 'auth0|123',
        email: 'admin@test.io',
        firstName: 'Admin',
        lastName: 'User',
        status: 'verified',
        otpHash: 'sensitive-otp-hash',
        otpHashExpiration: '2026-01-01T00:10:00.000Z',
        otpAttempts: 2,
        otpLastSentAt: '2026-01-01T00:00:00.000Z',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
        deletedAt: null,
        role: 'platform-admin',
      }
      const expectedDto = {
        id: 'user-id',
        email: 'admin@test.io',
        firstName: 'Admin',
        lastName: 'User',
        status: 'verified',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
        role: 'platform-admin',
      } satisfies CurrentActiveUserDto
      const upstream = nock('https://core-api.test')
        .get('/user/lookup')
        .query({ auth0UserId: 'auth0|123' })
        .reply(200, upstreamUser)
      const service = createAuthService(
        { error: vi.fn() } as never,
        createHttpClient({ baseURL: 'https://core-api.test' }),
      )

      const response = await service.retrieveCurrentActiveUser('auth0|123')

      expect(response).toEqual(expectedDto)
      expect(upstream.isDone()).toBe(true)
    })

    it('rejects an empty Auth0 user ID without calling the Core API', async () => {
      const logger = { error: vi.fn() }
      const coreApiClient = { get: vi.fn() }
      const service = createAuthService(logger as never, coreApiClient as never)

      await expect(service.retrieveCurrentActiveUser('')).rejects.toMatchObject({
        message: 'No valid user is provided',
        statusCode: 400,
      })
      expect(coreApiClient.get).not.toHaveBeenCalled()
      expect(logger.error).toHaveBeenCalledWith({ message: 'No valid user is provided' })
    })

    it('returns not found when the Core API has no matching user', async () => {
      const logger = { error: vi.fn() }
      const coreApiClient = { get: vi.fn().mockResolvedValue(null) }
      const service = createAuthService(logger as never, coreApiClient as never)

      await expect(service.retrieveCurrentActiveUser('auth0|missing')).rejects.toMatchObject({
        message: 'No user found',
        statusCode: 404,
      })
      expect(coreApiClient.get).toHaveBeenCalledWith('/user/lookup', {
        params: { auth0UserId: 'auth0|missing' },
      })
      expect(logger.error).toHaveBeenCalledWith({ message: 'No user found' })
    })
  })
})
