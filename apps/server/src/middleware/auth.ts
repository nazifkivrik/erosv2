import type { FastifyInstance } from 'fastify'
import { UnauthorizedError } from '@/plugins/error-handler'

const PUBLIC_ROUTES = [
  '/api/auth/login',
  '/api/auth/verify',
  '/api/auth/setup',
  '/api/setup/status',
  '/api/health',
]

export function registerAuthMiddleware(app: FastifyInstance): void {
  app.addHook('onRequest', async (request) => {
    const url = request.url

    // Skip non-API routes
    if (!url.startsWith('/api/')) return

    // Skip public routes
    if (PUBLIC_ROUTES.some((route) => url.startsWith(route))) return

    // Check authentication
    if (!request.session.user) {
      throw new UnauthorizedError('Authentication required')
    }
  })
}
