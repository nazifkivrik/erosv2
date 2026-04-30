import type { FastifyPluginCallback } from 'fastify'
import type { AuthController } from '@/controllers/auth-controller'

export const authRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.post('/api/auth/login', async (request, reply) => {
    return app.diScope.authController.login(request, reply)
  })

  app.post('/api/auth/logout', async (request, reply) => {
    return app.diScope.authController.logout(request, reply)
  })

  app.get('/api/auth/verify', async (request, reply) => {
    return app.diScope.authController.verify(request, reply)
  })

  // Setup routes — creating the initial admin user
  app.get('/api/setup/status', async (request, reply) => {
    return app.diScope.authController.setupStatus(request, reply)
  })

  app.post('/api/auth/setup', async (request, reply) => {
    return app.diScope.authController.setup(request, reply)
  })

  app.post('/api/auth/change-password', async (request, reply) => {
    return app.diScope.authController.changePassword(request, reply)
  })

  done()
}