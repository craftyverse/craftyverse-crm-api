import { coreApiHttpClient, HttpClientError } from '@/lib/http/client/http-client'
import { createSubjectService } from './subject.service'

describe('createSubjectService', () => {
  const logger = { error: vi.fn() }
  const service = createSubjectService(logger as never)
  const request = {
    body: {
      code: 'COMP101',
      name: 'Introduction to Computer Science',
      type: 'university',
      status: 'draft',
      institutionId: '11111111-1111-4111-8111-111111111111',
      owningFacultyId: '22222222-2222-4222-8222-222222222222',
    },
    createdBy: '33333333-3333-4333-8333-333333333333',
  } satisfies Parameters<typeof service.createSubject>[0]

  afterEach(() => vi.restoreAllMocks())

  describe('createSubject', () => {
    it.each([
      {},
      {
        abbreviatedName: 'Intro to CS',
        description: 'An introduction to computing',
        themeColor: '#123456',
        brandImageAssetId: '44444444-4444-4444-8444-444444444444',
      },
      { abbreviatedName: '', description: '' },
    ])('posts subject fields %j with the creator ID and returns the response unchanged', async (fields) => {
      const body = Object.freeze({ ...request.body, ...fields })
      const response = { ...body, id: 'subject-id' }
      const post = vi.spyOn(coreApiHttpClient, 'post').mockResolvedValue(response)

      await expect(service.createSubject({ ...request, body })).resolves.toBe(response)

      expect(post).toHaveBeenCalledExactlyOnceWith('/subject', {
        ...body,
        createdById: request.createdBy,
      })
      expect(body).not.toHaveProperty('createdById')
      expect(logger.error).not.toHaveBeenCalled()
    })

    it('uses the supplied creator ID even if the body contains a creator ID', async () => {
      const body = { ...request.body, createdById: 'untrusted-user-id' }
      const post = vi.spyOn(coreApiHttpClient, 'post').mockResolvedValue({ id: 'subject-id' })

      await service.createSubject({ ...request, body })

      expect(post).toHaveBeenCalledExactlyOnceWith('/subject', {
        ...request.body,
        createdById: request.createdBy,
      })
      expect(body.createdById).toBe('untrusted-user-id')
    })

    it.each([
      new HttpClientError({
        cause: new Error('upstream failure'),
        data: { code: 'SUBJECT_CODE_CONFLICT', message: 'Subject already exists' },
        message: 'Core API request failed',
        status: 409,
      }),
      new HttpClientError({
        cause: new Error('upstream failure'),
        data: { message: 'Database unavailable' },
        message: 'Core API request failed',
        status: 503,
      }),
      new Error('Connection failed'),
    ])('logs and preserves Error failures: %s', async (error) => {
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(error)

      await expect(service.createSubject(request)).rejects.toBe(error)

      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(failure)

      await expect(service.createSubject(request)).rejects.toBe(failure)

      expect(logger.error).not.toHaveBeenCalled()
    })
  })
})
