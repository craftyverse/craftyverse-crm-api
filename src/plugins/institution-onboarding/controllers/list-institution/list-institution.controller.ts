import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { transformInstitutionItem } from '@/plugins/institution-onboarding/dto/list-institution-item'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const ListInstitutionSchema: RouteSchema = {
  description: 'List institutions',
  tags: ['institution'],
  querystring: CrmType.institution.ListInstitutionQueryStringSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.institution.ListInstitutionResponseSchema,
  },
}

export const ListInstitutionRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: ListInstitutionSchema,
}

export const listInstitutionController = async (
  request: FastifyRequest<{
    Querystring: CrmType.institution.ListInstitutionQueryString
    Reply: CrmType.institution.ListInstitutionResponse
  }>,
  reply: FastifyReply,
) => {
  const institutionService = request.server.services.institution(request.log)
  const { page, pageSize } = request.query

  if (!page || !pageSize) {
    const message = 'invalid query string provided'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const institutionListResponse = await institutionService.listInstitution({ page, pageSize })

  const transformedInstitutionList = institutionListResponse.data.map((institution) =>
    transformInstitutionItem({ institution }),
  )

  const response: CrmType.institution.ListInstitutionResponse = {
    data: transformedInstitutionList,
    pagination: institutionListResponse.pagination,
  }

  return reply.status(200).send(response)
}
