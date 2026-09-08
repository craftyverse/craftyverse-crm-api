import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'

export const CreateInstitutionSchema: RouteSchema = {
  description: 'Create an institution',
  tags: ['institution'],
  body: CrmType.institution.CreateInstitutionRequestSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.institution.CreateInstitutionResponseSchema,
  },
}

export const CreateInstitutionRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: CreateInstitutionSchema,
}

export const createInstitutionController = async (
  request: FastifyRequest<{
    Body: CrmType.institution.CreateInstitutionRequest
    Reply: CrmType.institution.CreateInstitutionResponse
  }>,
  reply: FastifyReply,
) => {
  const institutionSerivce = request.server.services.institution(request.log)
  const requestBody = request.body

  const createdInstitution = await institutionSerivce.createInstitution(requestBody)

  const response = {
    id: createdInstitution.id,
    name: createdInstitution.name,
  }

  return reply.status(200).send(response)
}
