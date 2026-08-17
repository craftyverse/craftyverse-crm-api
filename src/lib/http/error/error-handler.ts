import { HttpClientError } from '@/lib/http/client/http-client'
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

type ErrorBody = {
  code?: string
  message: string
}

type ErrorResponse = {
  body: ErrorBody
  statusCode: number
}

const isTimeoutError = (error: HttpClientError) => error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'

/** Normalises failures for which an upstream service did not provide a domain error translation. */
export const getHttpClientErrorResponse = (error: HttpClientError): ErrorResponse => {
  if (isTimeoutError(error)) {
    return {
      body: {
        code: 'UPSTREAM_TIMEOUT',
        message: 'An upstream service timed out',
      },
      statusCode: 504,
    }
  }

  if (error.status === 429) {
    return {
      body: {
        code: 'UPSTREAM_RATE_LIMITED',
        message: 'An upstream service is temporarily unavailable',
      },
      statusCode: 503,
    }
  }

  if (error.status === 503) {
    return {
      body: {
        code: 'UPSTREAM_UNAVAILABLE',
        message: 'An upstream service is temporarily unavailable',
      },
      statusCode: 503,
    }
  }

  return {
    body: {
      code: 'UPSTREAM_FAILURE',
      message: 'An upstream service request failed',
    },
    statusCode: 502,
  }
}

const getLocalErrorResponse = (error: FastifyError): ErrorResponse => {
  if (error.validation) {
    return {
      body: { message: error.message },
      statusCode: 400,
    }
  }

  if (createHttpError.isHttpError(error)) {
    const body: ErrorBody = {
      message: error.expose ? error.message : 'An unexpected error occurred',
    }

    if (typeof error.code === 'string') body.code = error.code

    return {
      body,
      statusCode: error.statusCode,
    }
  }

  return {
    body: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
    statusCode: 500,
  }
}

/** Serialises local application errors and safely normalises unhandled upstream failures. */
export const sharedErrorHandler = (error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
  if (error instanceof HttpClientError) {
    const response = getHttpClientErrorResponse(error)

    request.log.error({
      err: error,
      upstream: {
        code: error.code,
        method: error.method,
        status: error.status,
        url: error.url,
      },
    })

    return reply.code(response.statusCode).send(response.body)
  }

  const response = getLocalErrorResponse(error)

  if (response.statusCode >= 500) {
    request.log.error({ err: error })
  } else {
    request.log.warn({
      err: error,
      code: response.body.code,
      statusCode: response.statusCode,
    })
  }

  return reply.code(response.statusCode).send(response.body)
}
