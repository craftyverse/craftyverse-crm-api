import type { FastifyInstance } from 'fastify'
import {
  createSubjectController,
  CreateSubjectRouteOption,
} from './controllers/create-subject/create-subject.controller'
import {
  listSubjectByFacultyController,
  ListSubjectByFacultyRouteOptions,
} from './controllers/list-subject-by-faculty/list-subject-by-faculty.controller'

export const subjectRoutes = (fastify: FastifyInstance) => {
  fastify.post('/', CreateSubjectRouteOption, createSubjectController)
  fastify.get('/:facultyId', ListSubjectByFacultyRouteOptions, listSubjectByFacultyController)
}

export default async function (fastify: FastifyInstance) {
  fastify.register(subjectRoutes, { prefix: '/subject' })
}
