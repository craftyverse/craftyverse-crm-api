import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { setAccessTokenCookie } from '@/plugins/auth/utils/auth-cookies/auth-cookie'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const LoginSchema: RouteSchema = {
  description: 'Login user',
  tags: ['auth'],
  body: CrmType.auth.LoginRequestSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.auth.LoginReplySchema,
  },
}

export const LoginRouteOptions = {
  config: {
    requiresAccessToken: false,
  },
  schema: LoginSchema,
}

export const loginController = async (
  request: FastifyRequest<{
    Body: CrmType.auth.LoginRequest
    Reply: CrmType.auth.LoginReply
  }>,
  reply: FastifyReply,
) => {
  const authService = request.server.services.auth(request.log)
  const { email, password } = request.body
  const response = await authService.login({ email, password })

  if (response.user.role !== 'platform-admin') {
    const message = 'you are not authorised to login'
    request.log.error({ userEmail: response.user.email, message })
    throw createHttpError.Unauthorized(message)
  }

  if (!response.accessToken) {
    const message = 'access token was not issued'
    request.log.error({ email, message })
    throw createHttpError.BadRequest(message)
  }

  const claims = await authService.verifyAccessToken(response.accessToken)

  setAccessTokenCookie(reply, {
    accessToken: response.accessToken,
    ...(claims.exp !== undefined ? { expiresAt: claims.exp } : {}),
  })

  return reply.send({
    accessToken: response.accessToken,
    idToken: response.idToken,
    refreshToken: response.refreshToken,
    user: response.user,
  })
}
