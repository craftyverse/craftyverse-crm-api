import type { ServiceFactories } from '@/types/app'
import 'fastify'
import type { FastifySchema } from 'fastify'
import type { JwtPayload } from 'jsonwebtoken'

declare module 'fastify' {
  interface FastifyInstance {
    services: ServiceFactories
  }

  interface FastifyContextConfig {
    requiresAccessToken?: boolean
  }

  interface FastifyRequest {
    auth: JwtPayload | null
  }
}

declare global {
  type RouteSchema = FastifySchema & {
    description?: string
    tags?: string[]
  }
}
