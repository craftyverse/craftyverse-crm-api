import { coreApiHttpClient } from '@/lib/http/client/http-client'
import { translateInstitutionError } from '@/plugins/institution/errors/institution.error'
import type { CoreTypes } from '@craftyverse/types'
import type { FastifyBaseLogger } from 'fastify'

export interface InstitutionServiceType {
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
}

export const createInstitutionService = (logger: FastifyBaseLogger) => {
  const createInstitution: InstitutionServiceType['createInstitution'] = async (
    request: CoreTypes.institution.CreateInstitutionRequest,
  ) => {
    try {
      const response: CoreTypes.institution.CreateInstitutionReply = await coreApiHttpClient.post(
        '/institution',
        request,
      )
      return response
    } catch (error) {
      if (error instanceof Error) {
        const message = error.message
        logger.error({ message })
        throw translateInstitutionError(error)
      }

      throw error
    }
  }

  return {
    createInstitution,
  }
}

export type InstitutionService = ReturnType<typeof createInstitutionService>
