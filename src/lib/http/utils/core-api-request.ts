import type { FastifyBaseLogger } from 'fastify'

/** Creates a Core API request runner with consistent logging and unchanged error propagation. */
export const createCoreApiRequest = (logger: FastifyBaseLogger) =>
  async function callCoreApi<TResponse>(request: () => Promise<TResponse>): Promise<TResponse> {
    try {
      return await request()
    } catch (error) {
      if (error instanceof Error) {
        logger.error({ err: error }, 'Core API request failed')
        throw error
      }

      throw error
    }
  }
