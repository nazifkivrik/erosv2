import type { FastifyPluginCallback } from 'fastify'

export const userRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.get('/api/users/me', async (request, reply) => {
    return app.diScope.userController.getProfile(request, reply)
  })

  done()
}