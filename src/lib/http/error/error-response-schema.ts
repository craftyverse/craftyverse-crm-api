import { CommonTypes } from '@craftyverse/types'

/** Shared response schemas for the error envelope emitted by the CRM API. */
export const ApiErrorResponseSchemas = {
  '4xx': CommonTypes.ApiErrorSchema,
  '5xx': CommonTypes.ApiErrorSchema,
}
