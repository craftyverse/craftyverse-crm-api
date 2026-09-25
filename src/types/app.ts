import { coreApiHttpClient } from '@/lib/http/client/http-client'
import { createAuthService, type AuthService } from '@/plugins/auth/services/auth.service'
import {
  createDocumentUploaderService,
  type DocumentUploaderService,
} from '@/plugins/document-uploader/service/document-uploader.service'
import {
  createInstitutionOnboardingService,
  type InstitutionOnboardingService,
} from '@/plugins/institution-onboarding/service/institution-onboarding.service'
import type { FastifyBaseLogger, FastifyServerOptions } from 'fastify'

export type ServiceFactories = {
  auth: (logger: FastifyBaseLogger) => AuthService
  documentUploader: (logger: FastifyBaseLogger) => DocumentUploaderService
  institutionOnboarding: (logger: FastifyBaseLogger) => InstitutionOnboardingService
}

export type CreateAppOptions = FastifyServerOptions & {
  services?: Partial<ServiceFactories>
}

type ResolvedCreateAppOptions = {
  fastifyOptions: FastifyServerOptions
  services: ServiceFactories
}

export const resolveCreateAppOptions = (options: CreateAppOptions): ResolvedCreateAppOptions => {
  const { services: serviceOverrides = {}, ...fastifyOptions } = options
  const services: ServiceFactories = {
    auth: (logger) => createAuthService(logger, coreApiHttpClient),
    documentUploader: (logger) => createDocumentUploaderService(logger),
    institutionOnboarding: (logger) => createInstitutionOnboardingService(logger),
    ...serviceOverrides,
  }

  return { fastifyOptions, services }
}
