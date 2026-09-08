import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const CurrentActiveUserSchema: RouteSchema = {
  description: 'Retrieves the active current user',
  tags: ['auth'],
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.auth.CurrentActiveUserResponseSchema,
  },
}

export const CurrentActiveUserRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: CurrentActiveUserSchema,
}

export const currentActiveUserController = async (
  request: FastifyRequest<{
    Reply: CrmType.auth.CurrentActiveUserResponse
  }>,
  reply: FastifyReply,
) => {
  const authService = request.server.services.auth(request.log)
  const decodedToken = request.auth

  if (!decodedToken) {
    const message = 'Missing authenticated user'
    request.log.error({ message })
    throw createHttpError.Unauthorized(message)
  }

  const auth0Id = decodedToken.sub

  if (!auth0Id) {
    const message = 'No active user session'
    request.log.error({ message })
    throw createHttpError.Unauthorized(message)
  }

  const currentUser = await authService.retrieveCurrentActiveUser(auth0Id)

  return reply.status(200).send(currentUser)
}
