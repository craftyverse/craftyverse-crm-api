import { createHttpClient } from '@/lib/http/client/http-client'
import jwt from 'jsonwebtoken'
import nock from 'nock'
import { generateKeyPairSync } from 'node:crypto'
import { createAuthService } from '@/plugins/auth/services/auth.service'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const logger = { error: vi.fn() }
const service = () => createAuthService(logger as never, createHttpClient({ baseURL: 'https://core-api.test' }))
const token = (kid: string, options: jwt.SignOptions = {}) =>
  jwt.sign({}, privateKey, {
    algorithm: 'RS256',
    keyid: kid,
    issuer: 'https://auth.test/',
    audience: 'https://api.test',
    expiresIn: 300,
    ...options,
  })

describe('access token verification', () => {
  afterEach(() => nock.cleanAll())

  it('reuses signing keys across service instances and still rejects expired tokens', async () => {
    const kid = 'cached-key'
    const endpoint = nock('https://auth.test')
      .get('/.well-known/jwks.json')
      .once()
      .reply(200, {
        keys: [{ ...publicKey.export({ format: 'jwk' }), kid, use: 'sig', alg: 'RS256' }],
      })
    await expect(service().verifyAccessToken(token(kid))).resolves.toMatchObject({ aud: 'https://api.test' })
    expect(endpoint.isDone()).toBe(true)
    await expect(service().verifyAccessToken(token(kid))).resolves.toMatchObject({ aud: 'https://api.test' })
    await expect(service().verifyAccessToken(token(kid, { expiresIn: -1 }))).rejects.toMatchObject({
      name: 'TokenExpiredError',
    })
  })

  it('reports key endpoint connection resets as service unavailable', async () => {
    nock('https://auth.test')
      .get('/.well-known/jwks.json')
      .replyWithError(Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }))
    await expect(service().verifyAccessToken(token('unavailable-key'))).rejects.toMatchObject({ statusCode: 503 })
    expect(logger.error).toHaveBeenCalled()
  })
})
