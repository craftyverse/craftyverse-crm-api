import { ApiErrorResponseSchemas } from '@/lib/http/error/error-response-schema'
import { CrmType } from '@craftyverse/types' 
import type { FastifyReply, FastifyRequest } from 'fastify'
import createHttpError from 'http-errors'

export const RetrieveInstitutionSchema: RouteSchema = {
  params: CrmType.institution.
}