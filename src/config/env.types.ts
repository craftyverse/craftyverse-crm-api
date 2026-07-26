import { type Static, Type } from '@sinclair/typebox'

export const ConfigSchema = Type.Object({
  general: Type.Object({
    port: Type.Integer({ minimum: 1, maximum: 65535 }),
  }),
  env: Type.Object({
    name: Type.Union([Type.Literal('local'), Type.Literal('staging'), Type.Literal('production')]),
  }),
  urls: Type.Object({
    coreApi: Type.String(),
  }),
  security: Type.Object({
    coreApiServiceToken: Type.String({ minLength: 1 }),
  }),
  users: Type.Object({
    auth0: Type.Object({
      domain: Type.String({ minLength: 1 }),
      clientId: Type.String({ minLength: 1 }),
      clientSecret: Type.String({ minLength: 1 }),
      audience: Type.String({ minLength: 1 }),
    }),
  }),
})

export type ConfigType = Static<typeof ConfigSchema>
