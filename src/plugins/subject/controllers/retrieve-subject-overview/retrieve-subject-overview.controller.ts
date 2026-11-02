import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { transformRetrieveSubjectOverviewReply } from '@/plugins/subject/dto/retrieve-subject.dto'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const RetrieveSubjectOverviewSchema: RouteSchema = {
  description: 'Retrieve subject overview data',
  tags: ['subject'],
  params: CrmType.subject.RetrieveSubjectOverviewParamSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.subject.RetrieveSubjectOverviewReplySchema,
  },
}

export const RetrieveSubjectOverviewRouteOptions = {
  config: { requiresAccessToken: true },
  schema: RetrieveSubjectOverviewSchema,
}

export const retrieveSubjectOveerviewController = async (
  request: FastifyRequest<{
    Params: CrmType.subject.RetrieveSubjectOverviewParam
    Reply: CrmType.subject.RetrieveSubjectOverviewReply
  }>,
  reply: FastifyReply<{
    Reply: CrmType.subject.RetrieveSubjectOverviewReply
  }>,
) => {
  const { subjectId } = request.params

  if (!request.params || !subjectId) {
    const message = 'could not find requested subject'
    request.log.error({ message, internalMessage: `subjectId not provided` })
    throw createHttpError.BadGateway(message)
  }

  const subjectService = request.server.services.subject(request.log)
  const response = await subjectService.retrieveSubject(request.params)

  return reply.status(200).send(transformRetrieveSubjectOverviewReply(response))
}
