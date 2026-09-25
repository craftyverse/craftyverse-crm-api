import type { FastifyInstance } from 'fastify'
import {
  listDocumentsController,
  ListDocumentsRouteOptions,
} from './controllers/list-documents/list-documents.controller'
import {
  uploadDocumentController,
  UploadDocumentRouteOptions,
} from './controllers/upload-document/upload-document.controller'

export const documentUploaderRoutes = (fastify: FastifyInstance) => {
  fastify.post('/upload', UploadDocumentRouteOptions, uploadDocumentController)
  fastify.post('/', ListDocumentsRouteOptions, listDocumentsController)
}

export default async function (fastify: FastifyInstance) {
  fastify.register(documentUploaderRoutes, { prefix: '/document-uploader' })
}
