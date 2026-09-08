import type { FastifyInstance } from 'fastify'
import {
  createInstitutionController,
  CreateInstitutionRouteOptions,
} from './controllers/create-institution/create-institution.controller'
import {
  listInstitutionController,
  ListInstitutionRouteOptions,
} from './controllers/list-institution/list-institution.controller'

export const institutionRoutes = (fastify: FastifyInstance) => {
  fastify.post('/', CreateInstitutionRouteOptions, createInstitutionController)
  fastify.get('/', ListInstitutionRouteOptions, listInstitutionController)
}

export default async function (fastify: FastifyInstance) {
  fastify.register(institutionRoutes, { prefix: '/institution' })
}
