import { getAccessTokenCookieName } from '@/plugins/auth/utils/auth-cookies/auth-cookie'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

const requireAccessToken = async (request: FastifyRequest) => {
  if (request.routeOptions.config.requiresAccessToken === false) return

  const accessToken = request.cookies[getAccessTokenCookieName()]

  if (!accessToken) throw createHttpError.Unauthorized('Authentication required')

  const authService = request.server.services.auth(request.log)

  try {
    request.auth = await authService.verifyAccessToken(accessToken)
  } catch (error) {
    request.log.warn({ error, method: request.method, url: request.url }, 'Rejected invalid access token')
    throw createHttpError.Unauthorized('Invalid or expired access token')
  }
}

export const registerAccessTokenHook = (app: FastifyInstance) => {
  app.decorateRequest('auth', null)
  app.addHook('preHandler', requireAccessToken)
}
