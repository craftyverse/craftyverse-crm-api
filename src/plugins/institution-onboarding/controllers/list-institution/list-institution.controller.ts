import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { transformInstitutionItem } from '@/plugins/institution-onboarding/dto/list-institution-item'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const ListInstitutionSchema: RouteSchema = {
  description: 'List institutions',
  tags: ['institution-onboarding'],
  querystring: CrmType.institutionOnboarding.ListInstitutionQueryStringSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.institutionOnboarding.ListInstitutionResponseSchema,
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
    Querystring: CrmType.institutionOnboarding.ListInstitutionQueryString
    Reply: CrmType.institutionOnboarding.ListInstitutionResponse
  }>,
  reply: FastifyReply,
) => {
  const institutionOnboardingService = request.server.services.institutionOnboarding(request.log)
  const { page, pageSize } = request.query

  if (!page || !pageSize) {
    const message = 'invalid query string provided'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const institutionListResponse = await institutionOnboardingService.listInstitution({ page, pageSize })

  const transformedInstitutionList = institutionListResponse.data.map((institution) =>
    transformInstitutionItem({ institution }),
  )

  const response: CrmType.institutionOnboarding.ListInstitutionResponse = {
    data: transformedInstitutionList,
    pagination: institutionListResponse.pagination,
  }

  return reply.status(200).send(response)
}
