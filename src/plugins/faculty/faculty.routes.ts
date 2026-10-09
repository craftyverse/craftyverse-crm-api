import type { FastifyInstance } from 'fastify'
import { listFacultyController, ListFacultyRouteOptions } from './controllers/list-faculty/list-faculty.controller'
import {
  retrieveFacultyController,
  RetrieveFacultyRouteOptions,
} from './controllers/retrieve-faculty/retrieve-faculty.controller'
import {
  updateFacultyController,
  UpdateFacultyRouteOptions,
} from './controllers/update-faculty/update-faculty.controller'

export const facultyRoutes = (fastify: FastifyInstance) => {
  fastify.get('/institution/:institutionId', ListFacultyRouteOptions, listFacultyController)
  fastify.get('/:facultyId', RetrieveFacultyRouteOptions, retrieveFacultyController)
  fastify.patch('/', UpdateFacultyRouteOptions, updateFacultyController)
}

export default async function (fastify: FastifyInstance) {
  fastify.register(facultyRoutes, { prefix: '/faculty' })
}
