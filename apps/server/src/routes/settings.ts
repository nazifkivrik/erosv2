import type { FastifyPluginCallback } from 'fastify'

export const settingsRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.get('/api/settings', async (request, reply) => {
    return app.diScope.settingsController.getAll(request, reply)
  })

  app.get('/api/settings/:category', async (request, reply) => {
    return app.diScope.settingsController.getByCategory(request, reply)
  })

  app.put('/api/settings', async (request, reply) => {
    return app.diScope.settingsController.update(request, reply)
  })

  done()
}