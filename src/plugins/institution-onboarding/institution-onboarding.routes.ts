import {
  createFacultyController,
  CreateFacultyRouteOptions,
} from '@/plugins/institution-onboarding/controllers/create-faculty/create-faculty.controller'
import {
  createInstitutionController,
  CreateInstitutionRouteOptions,
} from '@/plugins/institution-onboarding/controllers/create-institution/create-institution.controller'
import {
  listFacultyController,
  ListFacultyRouteOptions,
} from '@/plugins/institution-onboarding/controllers/list-faculty/list-faculty.controller'
import {
  listInstitutionController,
  ListInstitutionRouteOptions,
} from '@/plugins/institution-onboarding/controllers/list-institution/list-institution.controller'
import {
  retrieveInstitutionController,
  RetrieveInstitutionRouteOptions,
} from '@/plugins/institution-onboarding/controllers/retrieve-institutiton/retrieve-institution.controller'
import {
  updateInstitutionController,
  UpdateInstitutionRouteOptions,
} from '@/plugins/institution-onboarding/controllers/update-institution/update-institution.controller'
import type { FastifyInstance } from 'fastify'

export const institutionOnboardingRoutes = (fastify: FastifyInstance) => {
  fastify.post('/', CreateInstitutionRouteOptions, createInstitutionController)
  fastify.get('/', ListInstitutionRouteOptions, listInstitutionController)
  fastify.post('/create-faculty', CreateFacultyRouteOptions, createFacultyController)
  fastify.get('/:institutionId', RetrieveInstitutionRouteOptions, retrieveInstitutionController)
  fastify.get('/faculty/:institutionId', ListFacultyRouteOptions, listFacultyController)
  fastify.patch('/institution/:institutionId', UpdateInstitutionRouteOptions, updateInstitutionController)
}

export default async function (fastify: FastifyInstance) {
  fastify.register(institutionOnboardingRoutes, { prefix: '/institution-onboarding' })
}
