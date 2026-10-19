import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const RetrieveFacultySummarySchema: RouteSchema = {
  description: 'Retrieve faculty summary',
  tags: ['faculty'],
  params: CrmType.faculty.RetrieveFacultySummaryParamSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.faculty.RetrieveFacultySumaryReplySchema,
  },
}

export const RetrieveFacultySummaryRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: RetrieveFacultySummarySchema,
}

export const retrieveFacultySummaryController = async (
  request: FastifyRequest<{
    Params: CrmType.faculty.RetrieveFacultySummaryParam
    Reply: CrmType.faculty.RetrieveFacultySumaryReply
  }>,
  reply: FastifyReply<{
    Reply: CrmType.faculty.RetrieveFacultySumaryReply
  }>,
) => {
  const facultyService = request.server.services.faculty(request.log)
  const { facultyId } = request.params

  if (!facultyId) {
    const message = 'No facultyId provided'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const response: CrmType.faculty.RetrieveFacultySumaryReply = await facultyService.retrieveFacultySummary(
    request.params,
  )

  return reply.status(200).send(response)
}
