import { coreApiHttpClient } from '@/lib/http/client/http-client'
import { createCoreApiRequest } from '@/lib/http/utils/core-api-request'
import type { CoreTypes, CrmType } from '@craftyverse/types'
import type { FastifyBaseLogger } from 'fastify'

/** Core API operations for creating subjects. */
export interface SubjectServiceType {
  /**
   * Creates a subject through the Core API with the supplied creator ID.
   *
   * @param request - Subject details and the user creating the subject.
   * @param request.body - Subject fields forwarded to the Core API.
   * @param request.createdBy - Database user ID sent as `createdById`, overriding any value in the body.
   * @returns The created subject returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  createSubject: (request: {
    body: CrmType.subject.CreateSubjectRequest
    createdBy: string
  }) => Promise<CrmType.subject.CreateSubjectReply>
}

/**
 * Creates a subject service backed by the shared Core API HTTP client.
 *
 * @param logger - Logger used to record Core API request failures that are Error instances.
 * @returns Operations for creating subjects.
 */
export const createSubjectService = (logger: FastifyBaseLogger) => {
  const callCoreApi = createCoreApiRequest(logger)

  const createSubject: SubjectServiceType['createSubject'] = async (request) =>
    callCoreApi(() =>
      coreApiHttpClient.post<CoreTypes.subject.CreateSubjectRequest, CoreTypes.subject.CreateSubjectReply>('/subject', {
        ...request.body,
        createdById: request.createdBy,
      }),
    )

  return {
    createSubject,
  }
}
