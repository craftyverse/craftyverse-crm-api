import { createApp } from '@/app'
import { HttpClientError } from '@/lib/http/client/http-client'
import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CommonTypes, CoreTypes, CrmType } from '@craftyverse/types'
import { Value } from '@sinclair/typebox/value'
import type { FastifyInstance } from 'fastify'
import createHttpError from 'http-errors'
import {
  ListDocumentsRouteOptions,
  ListDocumentsSchema,
} from '@/plugins/document-uploader/controllers/list-documents/list-documents.controller'

const requestBody = {
  userEmail: 'ada@example.com',
  prefix: 'projects/2026',
} satisfies CoreTypes.documentUploader.ListDocumentsRequest

const coreUser = {
  id: 'user-id',
  auth0UserId: 'auth0|123',
  email: 'ada@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  status: 'verified',
  otpHash: 'sensitive-otp-hash',
  otpHashExpiration: null,
  otpAttempts: 0,
  otpLastSentAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  deletedAt: null,
  role: 'student',
} satisfies CommonTypes.User

describe('ListDocumentsSchema', () => {
  it('defines the list-documents route schema', () => {
    expect(ListDocumentsSchema).toEqual({
      description: 'List documents for a user',
      tags: ['document-uploader'],
      body: CoreTypes.documentUploader.ListDocumentsRequestSchema,
      response: {
        ...ApiErrorResponseSchemas,
        200: CrmType.documentUploader.ListDocumentsReplySchema,
      },
    })
  })

  it('requires an authenticated request', () => {
    expect(ListDocumentsRouteOptions.config.requiresAccessToken).toBe(true)
  })
})

describe('POST /document-uploader', () => {
  let app: FastifyInstance
  const listDocuments = vi.fn()
  const documentUploader = vi.fn().mockReturnValue({ listDocuments })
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

  beforeEach(() => vi.clearAllMocks())
  afterAll(async () => app.close())

  it('lists documents and returns the public user with the Core API document list', async () => {
    listDocuments.mockResolvedValue({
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
    })

    const response = await app.inject({
      method: 'POST',
      url: '/document-uploader',
      headers: { cookie: 'access_token=valid-access-token' },
      payload: requestBody,
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      user: {
        id: 'user-id',
        email: 'ada@example.com',
        firstName: 'Ada',
        lastName: 'Lovelace',
        status: 'verified',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
        role: 'student',
      },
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
    })
    expect(verifyAccessToken).toHaveBeenCalledWith('valid-access-token')
    expect(documentUploader).toHaveBeenCalledOnce()
    expect(listDocuments).toHaveBeenCalledWith(requestBody)
  })

  it('rejects an unauthenticated request before resolving the document uploader service', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/document-uploader',
      payload: requestBody,
    })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ code: 'UNAUTHORIZED', message: 'Authentication required' })
    expect(documentUploader).not.toHaveBeenCalled()
    expect(listDocuments).not.toHaveBeenCalled()
  })

  it('rejects an invalid request body before resolving the document uploader service', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/document-uploader',
      headers: { cookie: 'access_token=valid-access-token' },
      payload: {},
    })

    expect(response.statusCode).toBe(400)
    expect(documentUploader).not.toHaveBeenCalled()
    expect(listDocuments).not.toHaveBeenCalled()
  })

  it('propagates upstream domain errors through the shared error handler', async () => {
    listDocuments.mockRejectedValue(
      new HttpClientError({
        cause: createHttpError.NotFound('The provided user does not exist'),
        data: {
          code: 'NOT_FOUND',
          message: 'The provided user does not exist',
        },
        message: 'Core API request failed',
        status: 404,
      }),
    )

    const response = await app.inject({
      method: 'POST',
      url: '/document-uploader',
      headers: { cookie: 'access_token=valid-access-token' },
      payload: requestBody,
    })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({
      code: 'NOT_FOUND',
      message: 'The provided user does not exist',
    })
    expect(Value.Check(CommonTypes.ApiErrorSchema, response.json())).toBe(true)
    expect(listDocuments).toHaveBeenCalledWith(requestBody)
  })
})
