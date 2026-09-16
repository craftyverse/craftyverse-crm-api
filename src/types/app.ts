import { coreApiHttpClient } from '@/lib/http/client/http-client'
import { createAuthService, type AuthService } from '@/plugins/auth/services/auth.service'
import {
  createInstitutionService,
  type InstitutionService,
} from '@/plugins/institution-onboarding/service/institution-onboarding.service'
import type { FastifyBaseLogger, FastifyServerOptions } from 'fastify'

export type ServiceFactories = {
  auth: (logger: FastifyBaseLogger) => AuthService
  institution: (logger: FastifyBaseLogger) => InstitutionService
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
    institution: (logger) => createInstitutionService(logger),
    ...serviceOverrides,
  }

  return { fastifyOptions, services }
}
