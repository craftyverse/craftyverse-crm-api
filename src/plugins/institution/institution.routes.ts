import type { FastifyInstance } from 'fastify'
import {
  createInstitutionController,
  CreateInstitutionRouteOptions,
} from './controllers/create-institution/create-institution.controller'

export const institutionRoutes = (fastify: FastifyInstance) => {
  fastify.post('/', CreateInstitutionRouteOptions, createInstitutionController)
}

export default async function (fastify: FastifyInstance) {
  fastify.register(institutionRoutes, { prefix: '/institution' })
}
