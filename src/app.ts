import { coreApiHttpClient, httpClientErrorHandler } from '@/lib/http/client/http-client'
import { registerAccessTokenHook } from '@/plugins/auth/hooks/require-access-token'
import { createAuthService } from '@/plugins/auth/services/auth.service'
import type { CreateAppOptions, ServiceFactories } from '@/types/app'
import AutoLoad from '@fastify/autoload'
import fastifyCookie from '@fastify/cookie'
import cors from '@fastify/cors'
import fastify from 'fastify'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

/**
 * Creates and configures the Fastify application instance.
 *
 * Registers shared middleware and autoloads feature plugins from the plugins directory.
 *
 * @returns A configured Fastify application ready to listen or be injected in tests.
 */
export const createApp = async (options: CreateAppOptions = {}) => {
  const { services: serviceOverrides = {}, ...fastifyOptions } = options
  const services: ServiceFactories = {
    auth: (logger) => createAuthService(logger, coreApiHttpClient),
    ...serviceOverrides,
  }

  const app = fastify({
    bodyLimit: 2 * 1024 * 1024,
    logger: true,
    ...fastifyOptions,
  })

  app.setErrorHandler(httpClientErrorHandler)

  app.register(cors, {
    origin: true,
    credentials: true,
  })

  app.register(fastifyCookie)
  app.decorate('services', services)

  registerAccessTokenHook(app)

  /** AutoLoad **/
  // Do not touch the following lines
  // This loads all plugins defined in the plugins directory.
  await app.register(AutoLoad, {
    dir: join(__dirname, 'plugins'),
    dirNameRoutePrefix: false,
    ignorePattern: /(\(no-autoload\)(\/|$)|\.test\.(ts|js)x?$)/,
  })

  return app
}
