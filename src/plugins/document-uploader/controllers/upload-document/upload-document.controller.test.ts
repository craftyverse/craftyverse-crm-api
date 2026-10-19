import { createApp } from '@/app'
import { HttpClientError } from '@/lib/http/client/http-client'
import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CommonTypes, CoreTypes, CrmType } from '@craftyverse/types'
import { Value } from '@sinclair/typebox/value'
import type { FastifyInstance, InjectOptions } from 'fastify'
import createHttpError from 'http-errors'
import nock from 'nock'
import type { Readable } from 'node:stream'
import {
  UploadDocumentRouteOptions,
  UploadDocumentSchema,
} from '@/plugins/document-uploader/controllers/upload-document/upload-document.controller'

const uploadedDocument = {
  objectKey: 'documents/user-id/projects/2026/design.pdf',
  messageId: 'message-123',
  fileSize: '17',
  url: 'https://knowledge-base.s3.example.com/documents/user-id/projects/2026/design.pdf',
} satisfies CoreTypes.documentUploader.UploadDocumentReply

type MultipartOptions = {
  fileFieldName?: string | null
  fileName?: string
  fileBody?: string
  folderPath?: string | null
  userEmail?: string | null
  bucketName?: string | null
}

const multipartRequest = ({
  fileFieldName = 'file',
  fileName = 'design.pdf',
  fileBody = 'document contents',
  folderPath = 'projects/2026',
  userEmail = 'ada@example.com',
  bucketName = 'knowledge-base',
}: MultipartOptions = {}): Pick<InjectOptions, 'headers' | 'payload'> => {
  const boundary = 'craftyverse-test-boundary'
  const parts: string[] = []

  if (bucketName !== null) {
    parts.push(`--${boundary}\r\nContent-Disposition: form-data; name="bucketName"\r\n\r\n${bucketName}\r\n`)
  }

  if (folderPath !== null) {
    parts.push(`--${boundary}\r\nContent-Disposition: form-data; name="folderPath"\r\n\r\n${folderPath}\r\n`)
  }

  if (userEmail !== null) {
    parts.push(`--${boundary}\r\nContent-Disposition: form-data; name="userEmail"\r\n\r\n${userEmail}\r\n`)
  }

  if (fileFieldName !== null) {
    parts.push(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="${fileFieldName}"; filename="${fileName}"\r\n` +
        'Content-Type: application/pdf\r\n\r\n' +
        `${fileBody}\r\n`,
    )
  }

  parts.push(`--${boundary}--\r\n`)

  return {
    headers: {
      'content-type': `multipart/form-data; boundary=${boundary}`,
    },
    payload: parts.join(''),
  }
}

const readBody = async (body: Readable) => {
  const chunks: Buffer[] = []

  for await (const chunk of body) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }

  return Buffer.concat(chunks).toString()
}

describe('UploadDocumentSchema', () => {
  it('defines the upload route schema', () => {
    expect(UploadDocumentSchema).toEqual({
      description: 'Upload a document',
      tags: ['document-uploader'],
      response: {
        ...ApiErrorResponseSchemas,
        201: CrmType.documentUploader.UploadDocumentReplySchema,
      },
    })
  })

  it('requires an authenticated request', () => {
    expect(UploadDocumentRouteOptions.config.requiresAccessToken).toBe(true)
  })
})

describe('POST /document-uploader/upload', () => {
  let app: FastifyInstance
  const uploadDocument = vi.fn()
  const documentUploader = vi.fn().mockReturnValue({ uploadDocument })
  const verifyAccessToken = vi.fn().mockResolvedValue({ sub: 'auth0|platform-admin' })
  const auth = vi.fn().mockReturnValue({ verifyAccessToken })

  beforeAll(async () => {
    app = await createApp({
      logger: false,
      services: {
        auth: auth as never,
        documentUploader: documentUploader as never,
      },
    })
  })

  beforeEach(() => {
    vi.clearAllMocks()
    uploadDocument.mockImplementation(async ({ body }: { body: Readable }) => {
      await readBody(body)
      return uploadedDocument
    })
  })

  afterEach(() => nock.cleanAll())
  afterAll(async () => app.close())

  it('uploads the parsed document and returns the Core API response', async () => {
    const userLookup = nock('https://core-api.test')
      .get('/user/lookup')
      .query({ email: 'ada@example.com' })
      .reply(200, { id: 'user-id' })
    const request = multipartRequest()
    let forwardedBody = ''
    uploadDocument.mockImplementation(async ({ body }: { body: Readable }) => {
      forwardedBody = await readBody(body)
      return uploadedDocument
    })

    const response = await app.inject({
      ...request,
      method: 'POST',
      url: '/document-uploader/upload',
      headers: {
        ...request.headers,
        cookie: 'access_token=valid-access-token',
      },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json()).toEqual({ ...uploadedDocument, bucketName: 'knowledge-base' })
    expect(forwardedBody).toBe('document contents')
    expect(verifyAccessToken).toHaveBeenCalledWith('valid-access-token')
    expect(userLookup.isDone()).toBe(true)
    expect(documentUploader).toHaveBeenCalledOnce()
    expect(uploadDocument).toHaveBeenCalledWith({
      body: expect.any(Object),
      bucketName: 'knowledge-base',
      userId: 'user-id',
      folderPath: 'projects/2026',
      fileName: 'design.pdf',
      contentType: 'application/pdf',
    })
  })

  it('rejects an unauthenticated request before resolving the document uploader service', async () => {
    const response = await app.inject({
      ...multipartRequest(),
      method: 'POST',
      url: '/document-uploader/upload',
    })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ code: 'UNAUTHORIZED', message: 'Authentication required' })
    expect(documentUploader).not.toHaveBeenCalled()
    expect(uploadDocument).not.toHaveBeenCalled()
  })

  it('rejects non-multipart content before calling the upload service', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/document-uploader/upload',
      headers: {
        cookie: 'access_token=valid-access-token',
        'content-type': 'application/json',
      },
      payload: {},
    })

    expect(response.statusCode).toBe(415)
    expect(response.json()).toMatchObject({ message: 'Request must be multipart form data' })
    expect(uploadDocument).not.toHaveBeenCalled()
  })

  it.each([
    multipartRequest({ fileFieldName: null }),
    multipartRequest({ fileFieldName: 'document' }),
    multipartRequest({ folderPath: null }),
    multipartRequest({ userEmail: null }),
    multipartRequest({ bucketName: null }),
  ])('rejects an incomplete multipart body before calling the upload service', async (request) => {
    const response = await app.inject({
      ...request,
      method: 'POST',
      url: '/document-uploader/upload',
      headers: {
        ...request.headers,
        cookie: 'access_token=valid-access-token',
      },
    })

    expect(response.statusCode).toBe(400)
    expect(uploadDocument).not.toHaveBeenCalled()
  })

  it('propagates upstream domain errors through the shared error handler', async () => {
    const userLookup = nock('https://core-api.test')
      .get('/user/lookup')
      .query({ email: 'ada@example.com' })
      .reply(200, { id: 'user-id' })
    uploadDocument.mockImplementation(async ({ body }: { body: Readable }) => {
      await readBody(body)
      throw new HttpClientError({
        cause: createHttpError.NotFound('The provided user does not exist'),
        data: {
          code: 'NOT_FOUND',
          message: 'The provided user does not exist',
        },
        message: 'Core API request failed',
        status: 404,
      })
    })

    const request = multipartRequest()
    const response = await app.inject({
      ...request,
      method: 'POST',
      url: '/document-uploader/upload',
      headers: {
        ...request.headers,
        cookie: 'access_token=valid-access-token',
      },
    })

    expect(response.statusCode).toBe(404)
    expect(userLookup.isDone()).toBe(true)
    expect(response.json()).toEqual({
      code: 'NOT_FOUND',
      message: 'The provided user does not exist',
    })
    expect(Value.Check(CommonTypes.ApiErrorSchema, response.json())).toBe(true)
  })
})
