import { HttpClientError } from '@/lib/http/client/http-client'
import fastify, { type FastifyInstance } from 'fastify'
import createHttpError from 'http-errors'
import { getHttpClientErrorResponse, sharedErrorHandler } from './error-handler'

const upstreamError = (options: { code?: string; status?: number } = {}) =>
  new HttpClientError({
    cause: new Error('upstream failure'),
    data: undefined,
    message: 'Internal upstream detail',
    ...options,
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

  it('does not expose an unhandled upstream status or message', () => {
    expect(getHttpClientErrorResponse(upstreamError({ status: 401 }))).toEqual({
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
