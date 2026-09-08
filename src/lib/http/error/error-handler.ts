import { HttpClientError } from '@/lib/http/client/http-client'
import type { CommonTypes } from '@craftyverse/types'
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

type ErrorResponse = {
  body: CommonTypes.ApiError
  statusCode: number
}

const CLIENT_ERROR_CODES: Readonly<Record<number, string>> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  405: 'METHOD_NOT_ALLOWED',
  409: 'CONFLICT',
  410: 'GONE',
  422: 'UNPROCESSABLE_ENTITY',
  429: 'TOO_MANY_REQUESTS',
}

const getErrorCode = (statusCode: number) =>
  CLIENT_ERROR_CODES[statusCode] ?? (statusCode >= 400 && statusCode < 500 ? 'CLIENT_ERROR' : 'HTTP_ERROR')

const getStringProperty = (value: unknown, property: 'code' | 'message') => {
  if (typeof value !== 'object' || value === null || !(property in value)) return undefined

  const candidate = (value as Record<string, unknown>)[property]
  return typeof candidate === 'string' && candidate.trim() ? candidate : undefined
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

  if (error.status !== undefined && error.status >= 400 && error.status < 500) {
    return {
      body: {
        code: getStringProperty(error.data, 'code') ?? getErrorCode(error.status),
        message: getStringProperty(error.data, 'message') ?? 'An upstream service rejected the request',
      },
      statusCode: error.status,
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
      body: { code: 'VALIDATION_ERROR', message: error.message },
      statusCode: 400,
    }
  }

  if (createHttpError.isHttpError(error)) {
    const body: CommonTypes.ApiError = {
      code:
        error.statusCode >= 500
          ? 'INTERNAL_SERVER_ERROR'
          : typeof error.code === 'string'
            ? error.code
            : getErrorCode(error.statusCode),
      message: error.expose ? error.message : 'An unexpected error occurred',
    }

    return {
      body,
      statusCode: error.statusCode,
    }
  }

  if (error.statusCode !== undefined && error.statusCode >= 400 && error.statusCode < 500) {
    return {
      body: {
        code: getErrorCode(error.statusCode),
        message: error.message,
      },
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

/** Routes unmatched requests through the same structured error contract. */
export const sharedNotFoundHandler = (request: FastifyRequest) => {
  throw createHttpError.NotFound(`Route ${request.method}:${request.url} not found`)
}
