import type { FastifyInstance } from 'fastify'
import {
  createSubjectController,
  CreateSubjectRouteOption,
} from './controllers/create-subject/create-subject.controller'

export const subjectRoutes = (fastify: FastifyInstance) => {
  fastify.post('/', CreateSubjectRouteOption, createSubjectController)
}

export default async function (fastify: FastifyInstance) {
  fastify.register(subjectRoutes, { prefix: '/subject' })
}
