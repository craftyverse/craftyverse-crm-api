import {
  currentActiveUserController,
  CurrentActiveUserRouteOptions,
} from '@/plugins/auth/controllers/current-active-user/current-active-user.controller'
import { loginController, LoginRouteOptions } from '@/plugins/auth/controllers/login/login.controller'
import type { FastifyInstance } from 'fastify'

export const authRoutes = (fastify: FastifyInstance) => {
  fastify.get('/current-active-user', CurrentActiveUserRouteOptions, currentActiveUserController)
  fastify.post('/login', LoginRouteOptions, loginController)
}

export default async function (fastify: FastifyInstance) {
  fastify.register(authRoutes, { prefix: '/auth' })
}
