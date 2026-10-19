import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'
import { transformFaculty } from '@/plugins/faculty/dto/faculty-item.dto'

export const RetrieveFacultySchema: RouteSchema = {
  description: 'Retrieve a single faculty',
  tags: ['faculty'],
  params: CrmType.faculty.RetrieveFacultyParamSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.faculty.RetrieveFacultyReplySchema,
  },
}

export const RetrieveFacultyRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: RetrieveFacultySchema,
}

export const retrieveFacultyController = async (
  request: FastifyRequest<{
    Params: CrmType.faculty.RetrieveFacultyParam
    Reply: CrmType.faculty.RetrieveFacultyReply
  }>,
  reply: FastifyReply,
) => {
  const facultyService = request.server.services.faculty(request.log)
  const { facultyId } = request.params

  if (!facultyId) {
    const message = 'No facultyId provided'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const facultyResponse = await facultyService.retrieveFaculty({ facultyId })

  const response: CrmType.faculty.RetrieveFacultyReply = transformFaculty(facultyResponse)

  return reply.status(200).send(response)
}
