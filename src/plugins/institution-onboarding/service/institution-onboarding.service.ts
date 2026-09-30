import { coreApiHttpClient } from '@/lib/http/client/http-client'
import { createCoreApiRequest } from '@/lib/http/utils/core-api-request'
import type { CoreTypes } from '@craftyverse/types'
import type { FastifyBaseLogger } from 'fastify'

/** Core API operations for onboarding institutions. */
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
 * @returns Methods for creating, listing, retrieving, and updating institutions.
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

  const retrieveInstitution: InstitutionOnboardingServiceType['retrieveInstitution'] = async (
    param: CoreTypes.institution.RetrieveInstitutionParam,
  ) =>
    callCoreApi(() =>
      coreApiHttpClient.get<CoreTypes.institution.RetrieveInstitutionReply>(
        `/institution/${encodeURIComponent(param.institutionId)}`,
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
    retrieveInstitution,
    updateInstitution,
  }
}

/** Service instance returned by the institution onboarding service factory. */
export type InstitutionOnboardingService = ReturnType<typeof createInstitutionOnboardingService>
