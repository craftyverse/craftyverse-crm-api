import type { FastifyInstance } from 'fastify'
import {
  listFacultyController,
  ListFacultyRouteOptions,
} from '@/plugins/faculty/controllers/list-faculty/list-faculty.controller'
import {
  retrieveFacultySummaryController,
  RetrieveFacultySummaryRouteOptions,
} from '@/plugins/faculty/controllers/retrieve-faculty-summary/retrieve-faculty-summary.controller'
import {
  retrieveFacultyController,
  RetrieveFacultyRouteOptions,
} from '@/plugins/faculty/controllers/retrieve-faculty/retrieve-faculty.controller'
import {
  updateFacultyController,
  UpdateFacultyRouteOptions,
} from '@/plugins/faculty/controllers/update-faculty/update-faculty.controller'

export const facultyRoutes = (fastify: FastifyInstance) => {
  fastify.get('/institution/:institutionId', ListFacultyRouteOptions, listFacultyController)
  fastify.get('/:facultyId', RetrieveFacultyRouteOptions, retrieveFacultyController)
  fastify.get('/summary/:facultyId', RetrieveFacultySummaryRouteOptions, retrieveFacultySummaryController)
  fastify.patch('/', UpdateFacultyRouteOptions, updateFacultyController)
}

export default async function (fastify: FastifyInstance) {
  fastify.register(facultyRoutes, { prefix: '/faculty' })
}
