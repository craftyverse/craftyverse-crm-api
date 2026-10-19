import { HttpClientError } from '@/lib/http/client/http-client'
import { getHttpClientErrorResponse, sharedErrorHandler, sharedNotFoundHandler } from '@/lib/http/error/error-handler'
import fastify, { type FastifyInstance } from 'fastify'
import createHttpError from 'http-errors'

const upstreamError = (options: { code?: string; data?: unknown; status?: number } = {}) =>
  new HttpClientError({
    cause: new Error('upstream failure'),
    data: options.data,
    message: 'Internal upstream detail',
    ...(options.code !== undefined ? { code: options.code } : {}),
    ...(options.status !== undefined ? { status: options.status } : {}),
  })

describe('getHttpClientErrorResponse', () => {
  it('maps an upstream timeout to gateway timeout', () => {
    expect(getHttpClientErrorResponse(upstreamError({ code: 'ETIMEDOUT' }))).toEqual({
      body: {
        code: 'UPSTREAM_TIMEOUT',
        message: 'An upstream service timed out',
      },
      statusCode: 504,
    })
  })

  it('maps upstream availability failures to service unavailable', () => {
    expect(getHttpClientErrorResponse(upstreamError({ status: 503 }))).toEqual({
      body: {
        code: 'UPSTREAM_UNAVAILABLE',
        message: 'An upstream service is temporarily unavailable',
      },
      statusCode: 503,
    })
  })

  it.each([
    [400, 'BAD_REQUEST'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [429, 'TOO_MANY_REQUESTS'],
  ])('preserves upstream %i responses with a stable fallback code', (status, code) => {
    expect(getHttpClientErrorResponse(upstreamError({ data: { message: 'Safe domain message' }, status }))).toEqual({
      body: {
        code,
        message: 'Safe domain message',
      },
      statusCode: status,
    })
  })

  it('preserves an upstream domain code', () => {
    expect(
      getHttpClientErrorResponse(
        upstreamError({
          data: { code: 'INSTITUTION_DOMAIN_CONFLICT', message: 'Domain already in use' },
          status: 409,
        }),
      ),
    ).toEqual({
      body: {
        code: 'INSTITUTION_DOMAIN_CONFLICT',
        message: 'Domain already in use',
      },
      statusCode: 409,
    })
  })

  it('does not expose a malformed upstream client-error body', () => {
    expect(getHttpClientErrorResponse(upstreamError({ data: { message: 123 }, status: 422 }))).toEqual({
      body: {
        code: 'UNPROCESSABLE_ENTITY',
        message: 'An upstream service rejected the request',
      },
      statusCode: 422,
    })
  })

  it('normalises other upstream server failures', () => {
    expect(
      getHttpClientErrorResponse(upstreamError({ data: { message: 'Database password was rejected' }, status: 500 })),
    ).toEqual({
      body: {
        code: 'UPSTREAM_FAILURE',
        message: 'An upstream service request failed',
      },
      statusCode: 502,
    })
  })

  it('normalises upstream network failures', () => {
    expect(getHttpClientErrorResponse(upstreamError({ code: 'ECONNREFUSED' }))).toEqual({
      body: {
        code: 'UPSTREAM_FAILURE',
        message: 'An upstream service request failed',
      },
      statusCode: 502,
    })
  })
})

describe('sharedErrorHandler', () => {
  let app: FastifyInstance

  beforeEach(() => {
    app = fastify({ logger: false })
    app.setErrorHandler(sharedErrorHandler)
    app.setNotFoundHandler(sharedNotFoundHandler)
  })

  afterEach(async () => app.close())

  it('preserves a trusted local HTTP error and its domain code', async () => {
    app.get('/error', async () => {
      throw createHttpError(409, 'Institution already exists', {
        code: 'INSTITUTION_DOMAIN_CONFLICT',
      })
    })

    const response = await app.inject({ method: 'GET', url: '/error' })

    expect(response.statusCode).toBe(409)
    expect(response.json()).toEqual({
      code: 'INSTITUTION_DOMAIN_CONFLICT',
      message: 'Institution already exists',
    })
  })

  it('adds a stable code to a local HTTP error without one', async () => {
    app.get('/error', async () => {
      throw createHttpError.NotFound('Institution not found')
    })

    const response = await app.inject({ method: 'GET', url: '/error' })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({
      code: 'NOT_FOUND',
      message: 'Institution not found',
    })
  })

  it('adds a stable code to Fastify validation errors', async () => {
    app.post(
      '/error',
      {
        schema: {
          body: {
            type: 'object',
            required: ['name'],
            properties: { name: { type: 'string' } },
          },
        },
      },
      async () => ({ ok: true }),
    )

    const response = await app.inject({ method: 'POST', url: '/error', payload: {} })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({
      code: 'VALIDATION_ERROR',
      message: expect.any(String),
    })
  })

  it('returns a structured not-found error for an unknown route', async () => {
    const response = await app.inject({ method: 'GET', url: '/missing' })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({
      code: 'NOT_FOUND',
      message: 'Route GET:/missing not found',
    })
  })

  it('does not expose unexpected local error details', async () => {
    app.get('/error', async () => {
      throw new Error('Database password was rejected')
    })

    const response = await app.inject({ method: 'GET', url: '/error' })

    expect(response.statusCode).toBe(500)
    expect(response.json()).toEqual({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    })
  })
})
