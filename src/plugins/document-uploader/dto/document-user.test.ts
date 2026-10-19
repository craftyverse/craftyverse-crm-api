import { transformDocumentUser } from '@/plugins/document-uploader/dto/document-user'

describe('transformDocumentUser', () => {
  it('returns only fields exposed by the CRM current-user DTO', () => {
    const result = transformDocumentUser({
      id: 'user-id',
      auth0UserId: 'auth0|123',
      email: 'ada@example.com',
      firstName: 'Ada',
      lastName: 'Lovelace',
      status: 'verified',
      otpHash: 'sensitive-otp-hash',
      otpHashExpiration: '2026-01-01T00:10:00.000Z',
      otpAttempts: 2,
      otpLastSentAt: '2026-01-01T00:00:00.000Z',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
      deletedAt: null,
      role: 'student',
    })

    expect(result).toEqual({
      id: 'user-id',
      email: 'ada@example.com',
      firstName: 'Ada',
      lastName: 'Lovelace',
      status: 'verified',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
      role: 'student',
    })
  })
})
