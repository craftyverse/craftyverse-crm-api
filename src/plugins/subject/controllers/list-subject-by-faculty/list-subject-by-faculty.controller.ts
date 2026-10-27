import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { transformSearchSubjectReply } from '@/plugins/subject/dto/search-subject.dto'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const ListSubjectByFacultySchema: RouteSchema = {
  description: 'List subjects belonging to a faculty',
  tags: ['subject'],
  params: CrmType.subject.ListSubjectByFacultyParamsSchema,
  querystring: CrmType.subject.ListSubjectByFacultyQuerySchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.subject.ListSubjectByFacultyReplySchema,
  },
}

export const ListSubjectByFacultyRouteOptions = {
  config: { requiresAccessToken: true },
  schema: ListSubjectByFacultySchema,
}

export const listSubjectByFacultyController = async (
  request: FastifyRequest<{
    Params: CrmType.subject.ListSubjectByFacultyParams
    Querystring: CrmType.subject.ListSubjectByFacultyQuery
    Reply: CrmType.subject.ListSubjectByFacultyReply
  }>,
  reply: FastifyReply<{ Reply: CrmType.subject.ListSubjectByFacultyReply }>,
) => {
  const { facultyId } = request.params

  if (!facultyId) {
    const message = 'No facultyId provided'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const subjectService = request.server.services.subject(request.log)
  const { q, semester, offeringYear, subjectLecturer, page, pageSize } = request.query
  const result = await subjectService.listSubjectByFaculty({
    facultyId,
    filters: {
      ...(q !== undefined ? { q } : {}),
      ...(semester !== undefined ? { semester } : {}),
      ...(offeringYear !== undefined ? { offeringYear } : {}),
      ...(subjectLecturer !== undefined ? { subjectLecturer } : {}),
      ...(page !== undefined ? { page } : {}),
      ...(pageSize !== undefined ? { pageSize } : {}),
    },
  })

  const response = transformSearchSubjectReply(result)

  return reply.status(200).send(response)
}
