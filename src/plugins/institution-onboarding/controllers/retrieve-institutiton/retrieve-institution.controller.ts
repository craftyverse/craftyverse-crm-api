import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const RetrieveInstitutionSchema: RouteSchema = {
  description: 'Retrieving a single institution',
  tags: ['institution-onboarding'],
  params: CrmType.institutionOnboarding.RetrieveInstitutionRequestSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.institutionOnboarding.RetrieveInstitutionReplySchema,
  },
}

export const RetrieveInstitutionRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: RetrieveInstitutionSchema,
}

export const retrieveInstitutionController = async (
  request: FastifyRequest<{
    Params: CrmType.institutionOnboarding.RetrieveInstitutionRequest
    Reply: CrmType.institutionOnboarding.RetrieveInstitutionReply
  }>,
  reply: FastifyReply,
) => {
  const institutionOnboardingService = request.server.services.institutionOnboarding(request.log)
  const { institutionId } = request.params

  if (!institutionId) {
    const message = 'No institution id provided'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const institution = await institutionOnboardingService.retrieveInstitution({ institutionId })

  // TODO: Get faculty Details
  // TODO: Get unit details

  const response: CrmType.institutionOnboarding.RetrieveInstitutionReply = institution

  return reply.status(200).send(response)
}
