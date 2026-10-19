import { transformCurrentActiveUser } from '@/plugins/auth/dto/current-active-user'

describe('transformCurrentActiveUser', () => {
  it('returns only fields exposed by the CRM current-user DTO', () => {
    const result = transformCurrentActiveUser({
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
    })

    expect(result).toEqual({
      id: 'user-id',
      email: 'admin@test.io',
      firstName: 'Admin',
      lastName: 'User',
      status: 'verified',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
      role: 'platform-admin',
    })
  })
})
