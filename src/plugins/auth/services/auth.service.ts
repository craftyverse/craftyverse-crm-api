import { config } from '@/config/env'
import type { HttpClient } from '@/lib/http/client/http-client'
import { transformCurrentActiveUser, type CurrentActiveUserDto } from '@/plugins/auth/dto/current-active-user'
import type { CoreTypes } from '@craftyverse/types'
import type { FastifyBaseLogger } from 'fastify'
import { default as createError, default as createHttpError } from 'http-errors'
import jwt, { type JwtPayload } from 'jsonwebtoken'
import JwksClient from 'jwks-rsa'

// Keep signing keys cached across request-scoped services.
const jwks = JwksClient({
  jwksUri: `https://${config.users.auth0.domain}/.well-known/jwks.json`,
  cache: true,
  cacheMaxEntries: 5,
  cacheMaxAge: 10 * 60 * 1000,
})

/** Creates a CRM authentication service backed by the Core API. */
export const createAuthService = (logger: FastifyBaseLogger, coreApiClient: HttpClient) => {
  const login = async (fields: CoreTypes.auth.LoginRequest): Promise<CoreTypes.auth.LoginReply> => {
    return coreApiClient.post('/auth/login', { ...fields })
  }

  const verifyAccessToken = async (accessToken: string): Promise<JwtPayload> => {
    const decoded = jwt.decode(accessToken, { complete: true })

    if (!decoded || !decoded.header.kid) {
      throw createError.Unauthorized('You are not authorised')
    }

    const signingKey = await jwks.getSigningKey(decoded.header.kid).catch((error: unknown) => {
      if (error && typeof error === 'object' && 'isEndpointUnavailable' in error && error.isEndpointUnavailable) {
        logger.error({ err: error }, 'Auth0 signing-key endpoint unavailable')
        throw createHttpError.ServiceUnavailable('Authentication is temporarily unavailable. Please try again.')
      }
      throw error
    })

    return jwt.verify(accessToken, signingKey.getPublicKey(), {
      algorithms: ['RS256'],
      issuer: `https://${config.users.auth0.domain}/`,
      audience: config.users.auth0.audience,
    }) as JwtPayload
  }

  const retrieveCurrentActiveUser = async (auth0UserId: string): Promise<CurrentActiveUserDto> => {
    if (!auth0UserId) {
      const message = 'No valid user is provided'
      logger.error({ message })
      throw createHttpError.BadRequest(message)
    }

    const existingUser = await coreApiClient.get<CoreTypes.user.RetrieveUserReply>('/user/lookup', {
      params: { auth0UserId },
    })

    if (!existingUser) {
      const message = 'No user found'
      logger.error({ message })
      throw createHttpError.NotFound(message)
    }

    return transformCurrentActiveUser(existingUser)
  }

  return { login, verifyAccessToken, retrieveCurrentActiveUser }
}

export type AuthService = ReturnType<typeof createAuthService>
