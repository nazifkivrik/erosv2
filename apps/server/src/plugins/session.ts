import type { FastifyPluginCallback } from 'fastify'
import fp from 'fastify-plugin'
import cookie from '@fastify/cookie'
import session from '@fastify/session'
import crypto from 'crypto'

const DEFAULT_SECRETS = ['change-me-in-production-min-32-chars!!', 'change-me-in-production'] as const

/**
 * Session plugin that configures cookie-based sessions.
 * Uses fp (fastify-plugin) to ensure decorators are available in the parent
 * scope for consistency with other plugins.
 */
const sessionPlugin: FastifyPluginCallback = async (app) => {
  await app.register(cookie)

  const envSecret = process.env.SESSION_SECRET
  let secret: string

  if (!envSecret || DEFAULT_SECRETS.includes(envSecret as typeof DEFAULT_SECRETS[number])) {
    if (envSecret && DEFAULT_SECRETS.includes(envSecret as typeof DEFAULT_SECRETS[number])) {
      app.log.warn('WARNING: Using default session secret. Set SESSION_SECRET environment variable for security.')
    }
    secret = crypto.randomBytes(32).toString('hex')
    app.log.warn('A random session secret was generated. Set SESSION_SECRET environment variable for stability across restarts.')
  } else {
    secret = envSecret
  }

  // 'auto': secure=true only when HTTPS is detected (not just NODE_ENV=production)
  // Docker deployments commonly use HTTP behind a reverse proxy that terminates TLS
  await app.register(session, {
    secret,
    cookie: {
      secure: 'auto',
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      sameSite: 'lax',
      path: '/',
    },
    saveUninitialized: false,
    rolling: true,
  })
}

export default fp(sessionPlugin, { name: 'session' })
