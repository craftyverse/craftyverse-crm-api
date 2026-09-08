import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import type { FastifyInstance } from 'fastify'

import { healthController } from './controllers/health.controller.ts'

/**
 * Registers health check routes for the API.
 *
 * @param app - Fastify instance receiving the health routes.
 */
export default async function healthRoutes(app: FastifyInstance) {
  app.get(
    '/health',
    {
      config: {
        requiresAccessToken: false,
      },
      schema: {
        response: ApiErrorResponseSchemas,
      },
    },
    healthController,
  )
}
