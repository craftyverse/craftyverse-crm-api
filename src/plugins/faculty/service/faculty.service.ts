import { coreApiHttpClient } from '@/lib/http/client/http-client'
import { createCoreApiRequest } from '@/lib/http/utils/core-api-request'
import { CoreTypes } from '@craftyverse/types'
import type { FastifyBaseLogger } from 'fastify'

/** Core API operations for creating, listing, updating, and retrieving faculties. */
export interface FacultyServiceType {
  /**
   * Creates a faculty associated with an institution through the Core API.
   *
   * @param params - Faculty details forwarded to the Core API.
   * @param params.institutionId - Identifier of the institution the faculty belongs to.
   * @param params.createdById - Identifier of the user creating the faculty.
   * @param params.type - Faculty category.
   * @param params.name - Display name of the faculty.
   * @param params.code - Faculty code.
   * @param params.status - Current lifecycle status of the faculty.
   * @param params.description - Description of the faculty, when available.
   * @returns The created faculty returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  createFaculty: (params: CoreTypes.faculty.CreateFacultyRequest) => Promise<CoreTypes.faculty.CreateFacultyReply>

  /**
   * Lists faculties associated with an institution through the Core API.
   *
   * @param args - Institution lookup and pagination options.
   * @param args.param - Institution lookup parameters forwarded to the Core API.
   * @param args.param.institutionId - Identifier of the institution whose faculties to list.
   * @param args.queryString - Pagination options forwarded to the Core API.
   * @param args.queryString.page - Requested page number, when provided.
   * @param args.queryString.pageSize - Number of faculties per page, when provided.
   * @returns Faculty data and pagination metadata returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  listFaculties: (args: {
    param: CoreTypes.faculty.ListFacultyParam
    queryString: CoreTypes.faculty.ListFacultyQueryString
  }) => Promise<CoreTypes.faculty.ListFacultyReply>

  /**
   * Updates selected fields on an existing faculty through the Core API.
   *
   * @param body - Faculty identifier and fields forwarded to the Core API.
   * @param body.facultyId - Identifier of the faculty to update.
   * @param body.fields - One or more mutable faculty fields and their new values.
   * @returns The updated faculty returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  updateFaculty: (body: CoreTypes.faculty.UpdateFacultyRequest) => Promise<CoreTypes.faculty.UpdateFacultyReply>

  /**
   * Retrieves a faculty by its identifier through the Core API.
   *
   * @param param - Faculty lookup parameters used to build the request URL.
   * @param param.facultyId - Identifier of the faculty to retrieve.
   * @returns The faculty returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  retrieveFaculty: (param: CoreTypes.faculty.RetrieveFacultyParam) => Promise<CoreTypes.faculty.RetrieveFacultyReply>

  retrieveFacultySummary: (
    param: CoreTypes.faculty.RetrieveFacultySummaryParam,
  ) => Promise<CoreTypes.faculty.RetrieveFacultySumaryReply>
}

/**
 * Creates a faculty service backed by the shared Core API HTTP client.
 *
 * @param logger - Logger used to record Core API request failures that are Error instances.
 * @returns Faculty operations shared across CRM workflows.
 */
export const createFacultyService = (logger: FastifyBaseLogger) => {
  const callCoreApi = createCoreApiRequest(logger)

  const createFaculty: FacultyServiceType['createFaculty'] = async (request) =>
    callCoreApi(() =>
      coreApiHttpClient.post<CoreTypes.faculty.CreateFacultyRequest, CoreTypes.faculty.CreateFacultyReply>(
        '/faculty',
        request,
      ),
    )

  const listFaculties: FacultyServiceType['listFaculties'] = async (args) =>
    callCoreApi(() =>
      coreApiHttpClient.get<CoreTypes.faculty.ListFacultyReply>(
        `/faculty/institution/${encodeURIComponent(args.param.institutionId)}`,
        { params: args.queryString },
      ),
    )

  const updateFaculty: FacultyServiceType['updateFaculty'] = async (body) =>
    callCoreApi(() =>
      coreApiHttpClient.patch<CoreTypes.faculty.UpdateFacultyRequest, CoreTypes.faculty.UpdateFacultyReply>(
        `/faculty`,
        body,
      ),
    )

  const retrieveFaculty: FacultyServiceType['retrieveFaculty'] = async (param) =>
    callCoreApi(() =>
      coreApiHttpClient.get<CoreTypes.faculty.RetrieveFacultyReply>(`/faculty/${encodeURIComponent(param.facultyId)}`),
    )

  const retrieveFacultySummary: FacultyServiceType['retrieveFacultySummary'] = async (param) =>
    callCoreApi(() =>
      coreApiHttpClient.get<CoreTypes.faculty.RetrieveFacultySumaryReply>(
        `faculty/summary/${encodeURIComponent(param.facultyId)}`,
      ),
    )

  return { createFaculty, listFaculties, updateFaculty, retrieveFaculty, retrieveFacultySummary }
}

/** Service instance returned by the faculty service factory. */
export type FacultyService = ReturnType<typeof createFacultyService>
