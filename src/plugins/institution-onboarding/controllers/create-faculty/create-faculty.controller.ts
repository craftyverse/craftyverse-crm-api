import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CommonTypes, CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { transformFacultyItem } from '../../dto/create-faculty-response'

export const CreateFacultySchema: RouteSchema = {
  description: 'Create an faculty for a particular institution',
  tags: ['institution-onboarding'],
  body: CrmType.institutionOnboarding.CreateFacultyRequestSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.institutionOnboarding.CreateFacultyReplySchema,
  },
}

export const CreateFacultyRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: CreateFacultySchema,
}

export const createFacultyController = async (
  request: FastifyRequest<{
    Body: CrmType.institutionOnboarding.CreateFacultyRequest
    Reply: CrmType.institutionOnboarding.CreateFacultyReply
  }>,
  reply: FastifyReply,
) => {
  const institutionOnboardingService = request.server.services.institutionOnboarding(request.log)
  const requestBody = request.body
  const defaultType = 'faculty'
  const defaultStatus = 'pending_review'

  const payload = {
    ...requestBody,
    type: defaultType,
    status: defaultStatus as CommonTypes.FacultyStatus,
  }

  const createdFaculty = await institutionOnboardingService.createFaculty(payload)

  const response = transformFacultyItem(createdFaculty)

  return reply.status(200).send(response)
}
