import { config } from '@/config/env'
import type { HttpClient } from '@/lib/http/client/http-client'
import type { CoreTypes } from '@craftyverse/types'
import type { FastifyBaseLogger } from 'fastify'
import createError from 'http-errors'
import jwt, { type JwtPayload } from 'jsonwebtoken'
import JwksClient from 'jwks-rsa'

/** Creates a CRM authentication service backed by the Core API. */
export const createAuthService = (_logger: FastifyBaseLogger, coreApiClient: HttpClient) => {
  const jwks = JwksClient({
    jwksUri: `https://${config.users.auth0.domain}/.well-known/jwks.json`,
    cache: true,
    cacheMaxEntries: 5,
    cacheMaxAge: 10 * 60 * 1000,
  })

  const login = async (fields: CoreTypes.auth.LoginRequest): Promise<CoreTypes.auth.LoginReply> => {
    return coreApiClient.post('/auth/login', { ...fields })
  }

  const verifyAccessToken = async (accessToken: string): Promise<JwtPayload> => {
    const decoded = jwt.decode(accessToken, { complete: true })

    if (!decoded || !decoded.header.kid) {
      throw createError.Unauthorized('You are not authorised')
    }

    const signingKey = await jwks.getSigningKey(decoded.header.kid)

    return jwt.verify(accessToken, signingKey.getPublicKey(), {
      algorithms: ['RS256'],
      issuer: `https://${config.users.auth0.domain}/`,
      audience: config.users.auth0.audience,
    }) as JwtPayload
  }

  return { login, verifyAccessToken }
}

export type AuthService = ReturnType<typeof createAuthService>
