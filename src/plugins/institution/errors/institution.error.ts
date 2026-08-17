import { HttpClientError } from '@/lib/http/client/http-client'
import createHttpError from 'http-errors'

type UpstreamErrorBody = {
  message?: string
}

/** Translates expected Core API institution failures into client-facing CRM errors. */
export const translateInstitutionError = (error: Error): Error => {
  if (!(error instanceof HttpClientError)) {
    return error
  }

  const upstream = error.data as UpstreamErrorBody | undefined
  const message = typeof upstream?.message === 'string' ? upstream.message : undefined

  if (error.status === 400) {
    return createHttpError(400, message ?? 'The institution details are invalid', {
      cause: error,
    })
  }

  if (error.status === 409) {
    return createHttpError(409, message ?? 'The institution already exists', {
      cause: error,
    })
  }

  return error
}
