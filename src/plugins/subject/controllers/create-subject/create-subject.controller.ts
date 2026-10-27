import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const CreateSubjectSchema: RouteSchema = {
  description: 'Creating a single sibject (unit)',
  tags: ['subject'],
  body: CrmType.subject.CreateSubjectRequestSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.subject.CreateSubjectReplySchema,
  },
}

export const CreateSubjectRouteOption = {
  config: {
    requiresAccessToken: true,
  },
  schema: CreateSubjectSchema,
}

export const createSubjectController = async (
  request: FastifyRequest<{
    Body: CrmType.subject.CreateSubjectRequest
    Reply: CrmType.subject.CreateSubjectReply
  }>,
  reply: FastifyReply<{
    Reply: CrmType.subject.CreateSubjectReply
  }>,
) => {
  const auth0UserId = request.auth?.sub
  const subjectService = request.server.services.subject(request.log)

  if (!auth0UserId) {
    const message = 'Not authenticated'
    request.log.error({ message })
    throw createHttpError.Unauthorized(message)
  }

  const authService = request.server.services.auth(request.log)
  const currentUser = await authService.retrieveCurrentActiveUser(auth0UserId)

  const payload = {
    body: request.body,
    createdBy: currentUser.id,
  }

  const subjectResponse = await subjectService.createSubject(payload)

  if (!subjectResponse) {
    const message = 'Failed to create subject'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const response: CrmType.subject.CreateSubjectReply = {
    message: 'Successfully created',
  }

  return reply.status(200).send(response)
}
