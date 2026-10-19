import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { transformDocumentUser } from '@/plugins/document-uploader/dto/document-user'
import { CoreTypes, CrmType } from '@craftyverse/types'
import type { FastifyReply, FastifyRequest } from 'fastify'

export const ListDocumentsSchema: RouteSchema = {
  description: 'List documents for a user',
  tags: ['document-uploader'],
  body: CoreTypes.documentUploader.ListDocumentsRequestSchema,
  response: {
    ...ApiErrorResponseSchemas,
    200: CrmType.documentUploader.ListDocumentsReplySchema,
  },
}

export const ListDocumentsRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: ListDocumentsSchema,
}

export const listDocumentsController = async (
  request: FastifyRequest<{
    Body: CoreTypes.documentUploader.ListDocumentsRequest
  }>,
  reply: FastifyReply,
) => {
  const documentUploaderService = request.server.services.documentUploader(request.log)
  const documentsResponse = await documentUploaderService.listDocuments(request.body)

  return reply.status(200).send({
    user: transformDocumentUser(documentsResponse.user),
    documents: documentsResponse.documents,
  })
}
