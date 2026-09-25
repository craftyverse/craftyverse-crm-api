import { coreApiHttpClient } from '@/lib/http/client/http-client'
import { createCoreApiRequest } from '@/lib/http/utils/core-api-request'
import type { CoreTypes } from '@craftyverse/types'
import type { FastifyBaseLogger } from 'fastify'

/** Core API operations for onboarding institutions and managing their faculties. */
export interface InstitutionOnboardingServiceType {
  /**
   * Creates an institution associated with an existing location through the Core API.
   *
   * @param params - Institution details to persist.
   * @param params.name - Display name of the institution.
   * @param params.type - Category of institution, such as a school or university.
   * @param params.locationId - Identifier of the location associated with the institution.
   * @param params.website - Public website URL, when available.
   * @param params.domain - Institution-owned domain, when available.
   * @param params.logoAssetId - Identifier of the institution's logo asset, when available.
   * @param params.brandImageAssetId - Identifier of the institution's brand image asset, when available.
   * @param params.primaryBrandColor - Primary brand colour value, when available.
   * @param params.secondaryBrandColor - Secondary brand colour value, when available.
   * @param params.status - Current lifecycle status of the institution.
   * @returns The created institution returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  createInstitution: (
    params: CoreTypes.institution.CreateInstitutionRequest,
  ) => Promise<CoreTypes.institution.CreateInstitutionReply>

  /**
   * Lists institutions through the Core API using the supplied pagination options.
   *
   * @param query - Pagination options forwarded to the Core API.
   * @param query.page - Requested page number, when provided.
   * @param query.pageSize - Number of institutions per page, when provided.
   * @returns Institution data and pagination metadata returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  listInstitution: (
    query: CoreTypes.institution.ListInstitutionQueryString,
  ) => Promise<CoreTypes.institution.ListInstitutionResponse>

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
   * Retrieves an institution by its identifier through the Core API.
   *
   * @param Param - Institution lookup parameters forwarded to the Core API.
   * @param Param.institutionId - Identifier of the institution to retrieve.
   * @returns The institution returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  retrieveInstitution: (
    Param: CoreTypes.institution.RetrieveInstitutionParam,
  ) => Promise<CoreTypes.institution.RetrieveInstitutionReply>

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
   * Sends an institution update request through the Core API.
   *
   * @param args - Institution lookup parameters and update details.
   * @param args.param - Institution lookup parameters used to build the request URL.
   * @param args.param.institutionId - Identifier of the institution to update.
   * @param args.body - Institution update details forwarded to the Core API.
   * @returns The institution update reply returned by the Core API, without transformation.
   * @throws Propagates Core API request failures unchanged; Error instances are logged.
   */
  updateInstitution: (args: {
    param: CoreTypes.institution.UpdateInstitutionParam
    body: CoreTypes.institution.UpdateInstitutionRequest
  }) => Promise<CoreTypes.institution.UpdateInstitutionReply>
}

/**
 * Creates an institution onboarding service backed by the shared Core API HTTP client.
 *
 * @param logger - Logger used to record Core API request failures that are Error instances.
 * @returns Methods for creating, listing, retrieving, and updating institutions and creating and listing faculties.
 */
export const createInstitutionOnboardingService = (logger: FastifyBaseLogger) => {
  const callCoreApi = createCoreApiRequest(logger)

  const createInstitution: InstitutionOnboardingServiceType['createInstitution'] = async (
    request: CoreTypes.institution.CreateInstitutionRequest,
  ) =>
    callCoreApi(() =>
      coreApiHttpClient.post<
        CoreTypes.institution.CreateInstitutionRequest,
        CoreTypes.institution.CreateInstitutionReply
      >('/institution', request),
    )

  const listInstitution: InstitutionOnboardingServiceType['listInstitution'] = async (
    query: CoreTypes.institution.ListInstitutionQueryString,
  ) =>
    callCoreApi(() =>
      coreApiHttpClient.get<CoreTypes.institution.ListInstitutionResponse>('/institution', {
        params: query,
      }),
    )

  const createFaculty: InstitutionOnboardingServiceType['createFaculty'] = async (
    request: CoreTypes.faculty.CreateFacultyRequest,
  ) =>
    callCoreApi(() =>
      coreApiHttpClient.post<CoreTypes.faculty.CreateFacultyRequest, CoreTypes.faculty.CreateFacultyReply>(
        '/faculty',
        request,
      ),
    )

  const retrieveInstitution: InstitutionOnboardingServiceType['retrieveInstitution'] = async (
    param: CoreTypes.institution.RetrieveInstitutionParam,
  ) =>
    callCoreApi(() =>
      coreApiHttpClient.get<CoreTypes.institution.RetrieveInstitutionReply>(
        `/institution/${encodeURIComponent(param.institutionId)}`,
      ),
    )

  const listFaculties: InstitutionOnboardingServiceType['listFaculties'] = async (args: {
    param: CoreTypes.faculty.ListFacultyParam
    queryString: CoreTypes.faculty.ListFacultyQueryString
  }) =>
    callCoreApi(() =>
      coreApiHttpClient.get<CoreTypes.faculty.ListFacultyReply>(
        `/faculty/${encodeURIComponent(args.param.institutionId)}`,
        { params: args.queryString },
      ),
    )

  const updateInstitution: InstitutionOnboardingServiceType['updateInstitution'] = async (args: {
    param: CoreTypes.institution.UpdateInstitutionParam
    body: CoreTypes.institution.UpdateInstitutionRequest
  }) =>
    callCoreApi(() =>
      coreApiHttpClient.patch<
        CoreTypes.institution.UpdateInstitutionRequest,
        CoreTypes.institution.UpdateInstitutionReply
      >(`/institution/${encodeURIComponent(args.param.institutionId)}`, args.body),
    )

  return {
    createInstitution,
    listInstitution,
    createFaculty,
    retrieveInstitution,
    listFaculties,
    updateInstitution,
  }
}

/** Service instance returned by the institution onboarding service factory. */
export type InstitutionOnboardingService = ReturnType<typeof createInstitutionOnboardingService>
