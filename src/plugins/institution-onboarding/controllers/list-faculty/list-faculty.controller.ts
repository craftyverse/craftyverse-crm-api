import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'
import { transformListFacultyItem } from '../../dto/list-faculty-item'

export const ListFacultySchema: RouteSchema = {
  description: 'List faculties',
  tags: ['institution-onboarding'],
  querystring: CrmType.institutionOnboarding.ListFacultyQueryStringSchema,
  params: CrmType.institutionOnboarding.ListFacultyParamSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.institutionOnboarding.ListFacultyReplySchema,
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
    Querystring: CrmType.institutionOnboarding.ListFacultyQueryString
    Params: CrmType.institutionOnboarding.ListFacultyParam
    Reply: CrmType.institutionOnboarding.ListFacultyReply
  }>,
  reply: FastifyReply,
) => {
  const institutionOnboardingService = request.server.services.institutionOnboarding(request.log)
  const { institutionId } = request.params

  if (!institutionId) {
    const message = 'no params provided'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const facultyListResponse = await institutionOnboardingService.listFaculties({
    param: request.params,
    queryString: request.query,
  })

  const response: CrmType.institutionOnboarding.ListFacultyReply = {
    data: facultyListResponse.data.map((faculty) => transformListFacultyItem(faculty)),
    pagination: facultyListResponse.pagination,
  }

  return reply.status(200).send(response)
}
