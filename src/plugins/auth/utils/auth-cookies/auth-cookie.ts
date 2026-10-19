import { config } from '@/config/env'
import type { FastifyReply } from 'fastify'

const accessTokenCookieName = 'access_token'

type SetAccessTokenCookieOptions = {
  accessToken: string
  expiresAt?: number
}

export const setAccessTokenCookie = (reply: FastifyReply, { accessToken, expiresAt }: SetAccessTokenCookieOptions) => {
  const maxAge = expiresAt ? Math.max(0, expiresAt - Math.floor(Date.now() / 1000)) : undefined

  reply.setCookie(accessTokenCookieName, accessToken, {
    httpOnly: true,
    secure: config.env.name !== 'local',
    sameSite: 'lax',
    path: '/',
    ...(maxAge !== undefined ? { maxAge } : {}),
  })
}

export const clearAccessTokenCookie = (reply: FastifyReply) => {
  reply.clearCookie(accessTokenCookieName, {
    httpOnly: true,
    secure: config.env.name !== 'local',
    sameSite: 'lax',
    path: '/',
  })
}

export const getAccessTokenCookieName = () => accessTokenCookieName
