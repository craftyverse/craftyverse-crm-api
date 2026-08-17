import { HttpClientError } from '@/lib/http/client/http-client'
import { translateInstitutionError } from './institution.error'

const upstreamError = (status: number, data: object) =>
  new HttpClientError({
    cause: new Error('upstream failure'),
    data,
    message: 'Internal upstream detail',
    status,
  })

describe('translateInstitutionError', () => {
  it('preserves the message from an expected bad request', () => {
    const error = upstreamError(400, { message: 'The location is invalid' })

    expect(translateInstitutionError(error)).toMatchObject({
      cause: error,
      message: 'The location is invalid',
      statusCode: 400,
    })
  })

  it('uses the conflict fallback when the upstream response has no message', () => {
    const error = upstreamError(409, {})

    expect(translateInstitutionError(error)).toMatchObject({
      cause: error,
      message: 'The institution already exists',
      statusCode: 409,
    })
  })

  it('leaves unexpected upstream failures for the shared error handler', () => {
    const error = upstreamError(503, { message: 'Database unavailable' })

    expect(translateInstitutionError(error)).toBe(error)
  })

  it('returns non-HTTP-client errors unchanged', () => {
    const error = new Error('Unexpected local failure')

    expect(translateInstitutionError(error)).toBe(error)
  })
})
