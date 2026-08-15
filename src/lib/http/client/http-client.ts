import { config } from '@/config/env'
import { getUpstreamMessage } from '@/lib/http/error/http-error'
import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type CreateAxiosDefaults,
  isAxiosError,
} from 'axios'
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify'

export type HttpClientOptions = {
  baseURL: string
  headers?: CreateAxiosDefaults['headers']
  timeoutMs?: number
}

export type HttpClientRequestOptions = Pick<AxiosRequestConfig, 'headers' | 'params' | 'signal'>

export class HttpClientError extends Error {
  readonly code: string | undefined
  readonly data: unknown
  readonly method: string | undefined
  readonly status: number | undefined
  readonly statusText: string | undefined
  readonly url: string | undefined

  constructor(options: {
    cause: unknown
    code?: string
    data: unknown
    message: string
    method?: string
    status?: number
    statusText?: string
    url?: string
  }) {
    super(options.message)
    this.name = 'HttpClientError'
    this.cause = options.cause
    this.code = options.code
    this.data = options.data
    this.method = options.method
    this.status = options.status
    this.statusText = options.statusText
    this.url = options.url
  }
}

export const getHttpClientErrorResponse = (error: HttpClientError) => ({
  body: {
    message: getUpstreamMessage(error.data) ?? error.message,
  },
  statusCode: error.status ?? 500,
})

export const httpClientErrorHandler = (error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
  request.log.error(error)

  if (error instanceof HttpClientError) {
    const response = getHttpClientErrorResponse(error)

    return reply.code(response.statusCode).send(response.body)
  }

  return reply.code(error.statusCode ?? 500).send({
    message: error.message,
  })
}

const buildHttpClientError = (error: AxiosError, client: AxiosInstance) => {
  const method = error.config?.method?.toUpperCase()
  const url = error.config ? client.getUri(error.config) : undefined
  const status = error.response?.status
  const statusText = error.response?.statusText

  const httpClientErrorOptions: ConstructorParameters<typeof HttpClientError>[0] = {
    cause: error,
    data: error.response?.data,
    message:
      status && method && url
        ? `HTTP ${method} ${url} failed with ${status} ${statusText ?? ''}`.trim()
        : error.message,
  }

  if (error.code !== undefined) httpClientErrorOptions.code = error.code
  if (method !== undefined) httpClientErrorOptions.method = method
  if (status !== undefined) httpClientErrorOptions.status = status
  if (statusText !== undefined) httpClientErrorOptions.statusText = statusText
  if (url !== undefined) httpClientErrorOptions.url = url

  return new HttpClientError(httpClientErrorOptions)
}

export const createHttpClient = ({ baseURL, headers, timeoutMs = 10_000 }: HttpClientOptions) => {
  const axiosOptions: CreateAxiosDefaults = {
    baseURL,
    timeout: timeoutMs,
  }

  if (headers !== undefined) axiosOptions.headers = headers

  const client = axios.create(axiosOptions)

  const request = async <TResponse>(requestConfig: AxiosRequestConfig): Promise<TResponse> => {
    try {
      const response = await client.request<TResponse>(requestConfig)
      return response.data
    } catch (error) {
      if (isAxiosError(error)) throw buildHttpClientError(error, client)
      throw error
    }
  }

  return {
    delete: <TResponse>(url: string, options: HttpClientRequestOptions = {}) =>
      request<TResponse>({ ...options, method: 'DELETE', url }),
    get: <TResponse>(url: string, options: HttpClientRequestOptions = {}) =>
      request<TResponse>({ ...options, method: 'GET', url }),
    instance: client,
    patch: <TRequest, TResponse>(url: string, data?: TRequest, options: HttpClientRequestOptions = {}) =>
      request<TResponse>({ ...options, data, method: 'PATCH', url }),
    post: <TRequest, TResponse>(url: string, data?: TRequest, options: HttpClientRequestOptions = {}) =>
      request<TResponse>({ ...options, data, method: 'POST', url }),
    put: <TRequest, TResponse>(url: string, data?: TRequest, options: HttpClientRequestOptions = {}) =>
      request<TResponse>({ ...options, data, method: 'PUT', url }),
  }
}

export type HttpClient = ReturnType<typeof createHttpClient>

export const coreApiHttpClient = createHttpClient({
  baseURL: config.urls.coreApi,
  headers: {
    Authorization: `Bearer ${config.security.coreApiServiceToken}`,
  },
})
