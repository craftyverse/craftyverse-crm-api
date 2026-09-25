import { coreApiHttpClient } from '@/lib/http/client/http-client'
import { createCoreApiRequest } from '@/lib/http/utils/core-api-request'
import type { CoreTypes } from '@craftyverse/types'
import type { FastifyBaseLogger } from 'fastify'
import FormData from 'form-data'

/** Allows a 150MB upload to finish before the Core API request is abandoned. */
export const documentUploadRequestTimeoutMs = 300_000

/** Core API operations for uploading and listing a user's documents. */
export interface DocumentUploaderServiceType {
  /**
   * Uploads a document through the Core API.
   *
   * @param request - Document ownership, destination, content, and media type.
   * @param request.bucketName - Bucket that stores the document.
   * @param request.userId - Owner of the document.
   * @param request.folderPath - Destination folder within the user's documents.
   * @param request.fileName - Original file name.
   * @param request.body - File contents streamed to the Core API.
   * @param request.contentType - Media type of the file.
   * @returns The document upload reply from the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  uploadDocument: (
    request: CoreTypes.documentUploader.UploadDocumentRequest,
  ) => Promise<CoreTypes.documentUploader.UploadDocumentReply>

  /**
   * Lists documents for a user through the Core API.
   *
   * @param request - Document list filters forwarded to the Core API.
   * @returns Documents and the owning user returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  listDocuments: (
    request: CoreTypes.documentUploader.ListDocumentsRequest,
  ) => Promise<CoreTypes.documentUploader.ListDocumentsReply>
}

/**
 * Creates a document uploader service backed by the shared Core API HTTP client.
 *
 * @param logger - Logger used to record Core API request failures that are Error instances.
 * @returns Methods for uploading and listing documents.
 */
export const createDocumentUploaderService = (logger: FastifyBaseLogger) => {
  const callCoreApi = createCoreApiRequest(logger)

  const uploadDocument: DocumentUploaderServiceType['uploadDocument'] = async (request) => {
    const form = new FormData()
    form.append('bucketName', request.bucketName)
    form.append('userId', request.userId)
    form.append('folderPath', request.folderPath)
    form.append('file', request.body, {
      filename: request.fileName.replaceAll(/[\r\n"]/g, ''),
      contentType: request.contentType,
    })

    return callCoreApi(() =>
      coreApiHttpClient.post<FormData, CoreTypes.documentUploader.UploadDocumentReply>(
        '/document-uploader/upload',
        form,
        {
          headers: form.getHeaders(),
          maxBodyLength: Infinity,
          maxContentLength: Infinity,
          timeout: documentUploadRequestTimeoutMs,
        },
      ),
    )
  }

  const listDocuments: DocumentUploaderServiceType['listDocuments'] = async (request) =>
    callCoreApi(() =>
      coreApiHttpClient.post<
        CoreTypes.documentUploader.ListDocumentsRequest,
        CoreTypes.documentUploader.ListDocumentsReply
      >('/document-uploader/', request),
    )

  return {
    uploadDocument,
    listDocuments,
  }
}

/** Service instance returned by the document uploader service factory. */
export type DocumentUploaderService = ReturnType<typeof createDocumentUploaderService>
