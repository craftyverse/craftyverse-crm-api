import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const UpdateInstitutionSchema: RouteSchema = {
  description: 'Updating institution',
  tags: ['institution-onboarding'],
  body: CrmType.institutionOnboarding.UpdateInstitutionRequestSchema,
  params: CrmType.institutionOnboarding.UpdateInstitutionParamSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.institutionOnboarding.UpdateInstitutionReplySchema,
  },
}

export const UpdateInstitutionRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: UpdateInstitutionSchema,
}

export const updateInstitutionController = async (
  request: FastifyRequest<{
    Params: CrmType.institutionOnboarding.UpdateInstitutionParam
    Body: CrmType.institutionOnboarding.UpdateInstitutionRequest
  }>,
  reply: FastifyReply,
) => {
  if (!request.body || !request.params) {
    const message = 'not enough params'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const institutionOnboardingService = request.server.services.institutionOnboarding(request.log)

  const updatedInstitution = await institutionOnboardingService.updateInstitution({
    param: request.params,
    body: request.body,
  })

  const updatedinstitutionId = updatedInstitution.id

  return reply.status(200).send({ id: updatedinstitutionId })
}
