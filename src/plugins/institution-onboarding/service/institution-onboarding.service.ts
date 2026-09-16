import { coreApiHttpClient } from '@/lib/http/client/http-client'
import { createCoreApiRequest } from '@/lib/http/utils/core-api-request'
import type { CoreTypes } from '@craftyverse/types'
import type { FastifyBaseLogger } from 'fastify'

export interface InstitutionOnboardingServiceType {
  /**
   * Creates and persists an institution associated with an existing location.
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
   * @returns The persisted institution, including its location and transformed timestamp values.
   * @throws HttpError when PostgreSQL reports a recognised validation, relationship, uniqueness, or
   *   availability error. Unrecognised database and application errors are propagated unchanged.
   */
  createInstitution: (
    params: CoreTypes.institution.CreateInstitutionRequest,
  ) => Promise<CoreTypes.institution.CreateInstitutionReply>

  listInstitution: (
    query: CoreTypes.institution.ListInstitutionQueryString,
  ) => Promise<CoreTypes.institution.ListInstitutionResponse>

  createFaculty: (params: CoreTypes.faculty.CreateFacultyRequest) => Promise<CoreTypes.faculty.CreateFacultyReply>
}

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

  return {
    createInstitution,
    listInstitution,
    createFaculty,
  }
}

export type InstitutionOnboardingService = ReturnType<typeof createInstitutionOnboardingService>
