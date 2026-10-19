import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const UpdateFacultySchema: RouteSchema = {
  description: 'Updating faculty',
  tags: ['faculty'],
  body: CrmType.faculty.UpdateFacultyRequestSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.faculty.UpdateFacultyReplySchema,
  },
}

export const UpdateFacultyRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: UpdateFacultySchema,
}

export const updateFacultyController = async (
  request: FastifyRequest<{
    Body: CrmType.faculty.UpdateFacultyRequestSchema
    Reply: CrmType.faculty.UpdateFacultyReply
  }>,
  reply: FastifyReply,
) => {
  if (!request.body?.facultyId) {
    const message = 'not enough params'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const facultyService = request.server.services.faculty(request.log)

  const updatedFaculty = await facultyService.updateFaculty(request.body)

  const updatedFacultyId = updatedFaculty.id

  return reply.status(200).send({ id: updatedFacultyId })
}
