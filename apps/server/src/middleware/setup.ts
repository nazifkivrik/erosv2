import type { FastifyInstance } from 'fastify'
import { eq } from 'drizzle-orm'
import { users } from '@repo/database'

const PRE_SETUP_ROUTES = ['/api/auth/setup', '/api/setup/status', '/api/health']

let setupComplete: boolean | null = null

export function resetSetupCache(): void {
  setupComplete = null
}

export function registerSetupMiddleware(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    const url = request.url

    if (!url.startsWith('/api/')) return
    if (PRE_SETUP_ROUTES.some((route) => url.startsWith(route))) return

    if (setupComplete === null) {
      const db = app.db
      const [admin] = await db.select().from(users).where(eq(users.role, 'admin')).limit(1)
      setupComplete = !!admin
    }

    if (!setupComplete) {
      return reply.status(503).send({
        success: false,
        error: 'Setup required',
        code: 'SETUP_REQUIRED',
      })
    }
  })
}
