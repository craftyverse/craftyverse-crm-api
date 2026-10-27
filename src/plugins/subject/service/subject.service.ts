import { coreApiHttpClient } from '@/lib/http/client/http-client'
import { createCoreApiRequest } from '@/lib/http/utils/core-api-request'
import { CoreTypes, type CrmType } from '@craftyverse/types'
import type { FastifyBaseLogger } from 'fastify'

// Older Core response schemas omit this aggregate during serialization.
export type FacultySubjectSearchReply = CoreTypes.subject.SearchSubjectReply & {
  overallSummary: { collectionTotal?: number }
}

/** Core API operations for creating and searching subjects. */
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
  }) => Promise<CoreTypes.subject.CreateSubjectReply>

  /**
   * Lists subjects through the Core API for the supplied institution.
   *
   * @param institutionId - Institution ID forwarded as a Core API query parameter.
   * @returns The subject results, overall summary, and pagination returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  listSubjectByInstitution: (args: {
    institutionId: CrmType.subject.SearchSubjectQueryString['institutionId']
    filters?: Omit<CrmType.subject.SearchSubjectQueryString, 'institutionId'>
  }) => Promise<CoreTypes.subject.SearchSubjectReply>

  /**
   * Lists subjects through the Core API for the supplied faculty.
   *
   * @param args - Faculty scope and optional subject filters.
   * @param args.facultyId - Faculty ID forwarded as a Core API query parameter, overriding any value in the filters.
   * @param args.filters - Optional search and pagination filters, excluding faculty and institution IDs.
   * @returns The subject results, overall summary, and pagination returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  listSubjectByFaculty: (args: {
    facultyId: NonNullable<CrmType.subject.SearchSubjectQueryString['facultyId']>
    filters?: Omit<CrmType.subject.SearchSubjectQueryString, 'facultyId' | 'institutionId'>
  }) => Promise<FacultySubjectSearchReply>
}

/**
 * Creates a subject service backed by the shared Core API HTTP client.
 *
 * @param logger - Logger used to record Core API request failures that are Error instances.
 * @returns Operations for creating and searching subjects.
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

  const listSubjectByInstitution: SubjectServiceType['listSubjectByInstitution'] = async (args) =>
    callCoreApi(() =>
      coreApiHttpClient.get<CoreTypes.subject.SearchSubjectReply>('/subject', {
        params: { institutionId: args.institutionId, ...args.filters },
      }),
    )

  const listSubjectByFaculty: SubjectServiceType['listSubjectByFaculty'] = async (args) =>
    callCoreApi(() =>
      coreApiHttpClient.get<FacultySubjectSearchReply>('/subject', {
        params: { ...args.filters, facultyId: args.facultyId },
      }),
    )

  return {
    createSubject,
    listSubjectByInstitution,
    listSubjectByFaculty,
  }
}
