import { coreApiHttpClient } from '@/lib/http/client/http-client'
import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CoreTypes, CrmType } from '@craftyverse/types'
import type { MultipartFields } from '@fastify/multipart'
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

const multipartTextField = (fields: MultipartFields, fieldName: string) => {
  const field = fields[fieldName]

  if (!field || Array.isArray(field) || field.type !== 'field' || typeof field.value !== 'string') {
    return undefined
  }

  return field.value
}

export const UploadDocumentSchema: RouteSchema = {
  description: 'Upload a document',
  tags: ['document-uploader'],
  response: {
    ...ApiErrorResponseSchemas,
    201: CrmType.documentUploader.UploadDocumentReplySchema,
  },
}

export const UploadDocumentRouteOptions = {
  config: {
    requiresAccessToken: true,
  },
  schema: UploadDocumentSchema,
}

export const uploadDocumentController = async (request: FastifyRequest, reply: FastifyReply) => {
  const documentUploaderService = request.server.services.documentUploader(request.log)
  const contentType = request.headers['content-type']

  if (typeof contentType !== 'string' || !contentType.toLowerCase().startsWith('multipart/form-data')) {
    const message = 'Request must be multipart form data'
    request.log.error({ message })
    throw createHttpError.UnsupportedMediaType(message)
  }

  const uploadedFile = await request.file()

  if (!uploadedFile) {
    const message = 'A file is required'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  if (uploadedFile.fieldname !== 'file') {
    uploadedFile.file.resume()
    const message = 'The uploaded file must use the field name "file"'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const bucketName = multipartTextField(uploadedFile.fields, 'bucketName')
  const folderPath = multipartTextField(uploadedFile.fields, 'folderPath')
  const userEmail = multipartTextField(uploadedFile.fields, 'userEmail')

  if (!bucketName || !folderPath || !userEmail) {
    uploadedFile.file.resume()
    const message = 'Insufficient information to upload document'
    request.log.error({ message })
    throw createHttpError.BadRequest(message)
  }

  const existingUser = await coreApiHttpClient
    .get<CoreTypes.user.RetrieveUserReply>('/user/lookup', {
      params: { email: userEmail },
    })
    .catch((error: unknown) => {
      uploadedFile.file.resume()
      throw error
    })

  if (!existingUser?.id) {
    uploadedFile.file.resume()
    const message = 'The provided user does not exist'
    request.log.error({ message })
    throw createHttpError.NotFound(message)
  }

  const uploadedDocument = await documentUploaderService.uploadDocument({
    bucketName,
    userId: existingUser.id,
    folderPath,
    fileName: uploadedFile.filename,
    body: uploadedFile.file,
    contentType: uploadedFile.mimetype,
  })

  return reply.status(201).send({
    objectKey: uploadedDocument.objectKey,
    messageId: uploadedDocument.messageId,
    fileSize: uploadedDocument.fileSize,
    url: uploadedDocument.url,
    bucketName,
  } satisfies CrmType.documentUploader.UploadDocumentReply)
}
