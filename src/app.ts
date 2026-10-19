import { sharedErrorHandler, sharedNotFoundHandler } from '@/lib/http/error/error-handler'
import { registerAccessTokenHook } from '@/plugins/auth/hooks/require-access-token'
import { maxDocumentUploadBytes } from '@/plugins/document-uploader/limits'
import { resolveCreateAppOptions, type CreateAppOptions } from '@/types/app'
import AutoLoad from '@fastify/autoload'
import fastifyCookie from '@fastify/cookie'
import cors from '@fastify/cors'
import fastifyMultipart from '@fastify/multipart'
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
  const { fastifyOptions, services } = resolveCreateAppOptions(options)

  const app = fastify({
    bodyLimit: 2 * 1024 * 1024,
    logger: true,
    ...fastifyOptions,
  })

  app.setErrorHandler(sharedErrorHandler)
  app.setNotFoundHandler(sharedNotFoundHandler)

  app.register(cors, {
    origin: true,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH'],
  })

  app.register(fastifyCookie)
  app.register(fastifyMultipart, {
    limits: {
      files: 1,
      fileSize: maxDocumentUploadBytes,
    },
  })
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
