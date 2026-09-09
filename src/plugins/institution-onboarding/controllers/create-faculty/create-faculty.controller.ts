import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { transformFacultyItem } from '../../dto/create-faculty-response'

export const CreateFacultySchema: RouteSchema = {
  description: 'Create an faculty for a particular institution',
  tags: ['faculty'],
  body: CrmType.institution.CreateFacultyRequestSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.institution.CreateFacultyReplySchema,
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
    Body: CrmType.institution.CreateFacultyRequest
    Reply: CrmType.institution.CreateFacultyReply
  }>,
  reply: FastifyReply,
) => {
  const institutionService = request.server.services.institution(request.log)
  const requestBody = request.body

  const createdFaculty = await institutionService.createFaculty(requestBody)

  const response = transformFacultyItem(createdFaculty)

  return reply.status(200).send(response)
}
