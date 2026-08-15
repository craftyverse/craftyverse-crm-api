import type { AuthService } from '@/plugins/auth/services/auth.service'
import type { FastifyBaseLogger, FastifyServerOptions } from 'fastify'

export type ServiceFactories = {
  auth: (logger: FastifyBaseLogger) => AuthService
}

export type CreateAppOptions = FastifyServerOptions & {
  services?: Partial<ServiceFactories>
}
