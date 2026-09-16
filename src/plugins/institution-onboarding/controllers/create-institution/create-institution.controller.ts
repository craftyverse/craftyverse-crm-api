import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'

export const CreateInstitutionSchema: RouteSchema = {
  description: 'Create an institution',
  tags: ['institution-onboarding'],
  body: CrmType.institutionOnboarding.CreateInstitutionRequestSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.institutionOnboarding.CreateInstitutionResponseSchema,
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
    Body: CrmType.institutionOnboarding.CreateInstitutionRequest
    Reply: CrmType.institutionOnboarding.CreateInstitutionResponse
  }>,
  reply: FastifyReply,
) => {
  const institutionOnboardingService = request.server.services.institutionOnboarding(request.log)
  const requestBody = request.body

  const createdInstitution = await institutionOnboardingService.createInstitution(requestBody)

  const response = {
    id: createdInstitution.id,
    name: createdInstitution.name,
  }

  return reply.status(200).send(response)
}
