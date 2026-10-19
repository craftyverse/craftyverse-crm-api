import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'
import { transformFacultyListItem } from '@/plugins/faculty/dto/faculty-item.dto'

export const ListFacultySchema: RouteSchema = {
  description: 'List faculties with enriched data',
  tags: ['faculty'],
  params: CrmType.faculty.ListFacultyParamSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.faculty.ListFacultyReplySchema,
  },
}

export const ListFacultyRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: ListFacultySchema,
}

export const listFacultyController = async (
  request: FastifyRequest<{
    Params: CrmType.faculty.ListFacultyParam
    Reply: CrmType.faculty.ListFacultyReply
  }>,
  reply: FastifyReply,
) => {
  const facultyService = request.server.services.faculty(request.log)
  const { institutionId } = request.params

  if (!institutionId) {
    const message = 'no params provided'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const facultyListResponse = await facultyService.listFaculties({
    param: request.params,
    queryString: {
      page: 1,
      pageSize: 25,
    },
  })

  const response: CrmType.faculty.ListFacultyReply = facultyListResponse.data.map((facultyItem) => {
    return transformFacultyListItem(facultyItem)
  })

  return reply.status(200).send(response)
}
