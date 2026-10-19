import { coreApiHttpClient, HttpClientError } from '@/lib/http/client/http-client'
import type { CommonTypes, CoreTypes } from '@craftyverse/types'
import FormData from 'form-data'
import nock from 'nock'
import { PassThrough, Readable } from 'node:stream'
import {
  createDocumentUploaderService,
  documentUploadRequestTimeoutMs,
} from '@/plugins/document-uploader/service/document-uploader.service'

const coreUser = {
  id: 'user-id',
  auth0UserId: 'auth0|123',
  email: 'ada@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  status: 'verified',
  otpHash: null,
  otpHashExpiration: null,
  otpAttempts: 0,
  otpLastSentAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  deletedAt: null,
  role: 'student',
} satisfies CommonTypes.User

const uploadReply = {
  objectKey: 'documents/user-id/projects/2026/design.pdf',
  messageId: 'message-123',
  fileSize: '17',
  url: 'https://knowledge-base.s3.example.com/documents/user-id/projects/2026/design.pdf',
} satisfies CoreTypes.documentUploader.UploadDocumentReply

const upstreamError = (status: number, data: object) =>
  new HttpClientError({
    cause: new Error('upstream failure'),
    data,
    message: 'Core API request failed',
    status,
  })

const readBody = async (body: FormData) => {
  const chunks: Buffer[] = []

  for await (const chunk of body.pipe(new PassThrough())) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }

  return Buffer.concat(chunks).toString()
}

describe('createDocumentUploaderService', () => {
  const logger = { error: vi.fn() }
  const service = createDocumentUploaderService(logger as never)

  afterEach(() => vi.restoreAllMocks())

  describe('uploadDocument', () => {
    const uploadRequest = (): CoreTypes.documentUploader.UploadDocumentRequest => ({
      bucketName: 'knowledge-base',
      userId: 'user-id',
      folderPath: 'projects/2026',
      fileName: 'design.pdf',
      body: Readable.from(['document contents']),
      contentType: 'application/pdf',
    })
    const upload = () => service.uploadDocument(uploadRequest())

    it('posts the document to the Core API and returns the response', async () => {
      const post = vi.spyOn(coreApiHttpClient, 'post').mockResolvedValue(uploadReply)

      await expect(upload()).resolves.toEqual(uploadReply)
      expect(post).toHaveBeenCalledOnce()

      const [url, payload, options] = post.mock.calls[0] ?? []
      expect(url).toBe('/document-uploader/upload')
      expect(options).toMatchObject({
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
        timeout: documentUploadRequestTimeoutMs,
      })
      expect(String(options?.headers?.['content-type'])).toMatch(/^multipart\/form-data; boundary=.+/)

      const forwarded = await readBody(payload as FormData)
      expect(forwarded).toContain('name="bucketName"\r\n\r\nknowledge-base')
      expect(forwarded).toContain('name="userId"\r\n\r\nuser-id')
      expect(forwarded).toContain('name="folderPath"\r\n\r\nprojects/2026')
      expect(forwarded).toContain('name="file"; filename="design.pdf"')
      expect(forwarded).toContain('Content-Type: application/pdf')
      expect(forwarded).toContain('document contents')
      expect(logger.error).not.toHaveBeenCalled()
    })

    it('sends a streamed multipart upload through Axios', async () => {
      const upstream = nock('https://core-api.test')
        .post('/document-uploader/upload', (body) => {
          const encoded = Buffer.isBuffer(body) ? body.toString() : String(body)
          return (
            encoded.includes('name="bucketName"\r\n\r\nknowledge-base') &&
            encoded.includes('name="userId"\r\n\r\nuser-id') &&
            encoded.includes('name="folderPath"\r\n\r\nprojects/2026') &&
            encoded.includes('name="file"; filename="design.pdf"') &&
            encoded.includes('Content-Type: application/pdf') &&
            encoded.includes('document contents')
          )
        })
        .matchHeader('content-type', /^multipart\/form-data; boundary=.+/)
        .reply(201, uploadReply)

      try {
        await expect(upload()).resolves.toEqual(uploadReply)
        expect(upstream.isDone()).toBe(true)
      } finally {
        nock.cleanAll()
      }
    })

    it('logs and preserves expected Core API errors', async () => {
      const error = upstreamError(404, { code: 'NOT_FOUND', message: 'The provided user does not exist' })
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(error)

      await expect(upload()).rejects.toBe(error)
      expect(logger.error).toHaveBeenCalledOnce()
      expect(logger.error).toHaveBeenCalledWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(failure)

      await expect(upload()).rejects.toBe(failure)
      expect(logger.error).not.toHaveBeenCalled()
    })
  })

  describe('listDocuments', () => {
    const request = {
      userEmail: 'ada@example.com',
      prefix: 'projects/2026',
    } satisfies CoreTypes.documentUploader.ListDocumentsRequest

    const response = {
      user: coreUser,
      documents: [
        {
          objectKey: 'documents/user-id/projects/2026/design.pdf',
          fileName: 'design.pdf',
          fileType: 'pdf',
          size: 1024,
          lastModified: '2026-08-03T01:02:03.000Z',
          eTag: 'etag-123',
        },
      ],
    } satisfies CoreTypes.documentUploader.ListDocumentsReply

    it('posts the list request unchanged and returns the response', async () => {
      const post = vi.spyOn(coreApiHttpClient, 'post').mockResolvedValue(response)

      await expect(service.listDocuments(request)).resolves.toBe(response)
      expect(post).toHaveBeenCalledOnce()
      expect(post).toHaveBeenCalledWith('/document-uploader/', request)
      expect(logger.error).not.toHaveBeenCalled()
    })

    it.each([
      upstreamError(404, { code: 'NOT_FOUND', message: 'The provided user does not exist' }),
      upstreamError(503, { message: 'Storage unavailable' }),
      new Error('Connection failed'),
    ])('logs and preserves Error failures: %s', async (error) => {
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(error)

      await expect(service.listDocuments(request)).rejects.toBe(error)
      expect(logger.error).toHaveBeenCalledOnce()
      expect(logger.error).toHaveBeenCalledWith({ err: error }, 'Core API request failed')
    })

    it('rethrows non-Error failures without logging them', async () => {
      const failure = { reason: 'unexpected failure' }
      vi.spyOn(coreApiHttpClient, 'post').mockRejectedValue(failure)

      await expect(service.listDocuments(request)).rejects.toBe(failure)
      expect(logger.error).not.toHaveBeenCalled()
    })
  })
})
