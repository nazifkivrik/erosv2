import type { FastifyPluginCallback } from 'fastify'

export const qualityProfileRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.get('/api/quality-profiles', async (request, reply) => {
    return app.diScope.qualityProfileController.list(request, reply)
  })

  app.get('/api/quality-profiles/:id', async (request, reply) => {
    return app.diScope.qualityProfileController.getById(request, reply)
  })

  app.post('/api/quality-profiles', async (request, reply) => {
    return app.diScope.qualityProfileController.create(request, reply)
  })

  app.put('/api/quality-profiles/:id', async (request, reply) => {
    return app.diScope.qualityProfileController.update(request, reply)
  })

  app.delete('/api/quality-profiles/:id', async (request, reply) => {
    return app.diScope.qualityProfileController.delete(request, reply)
  })

  app.put('/api/quality-profiles/:id/default', async (request, reply) => {
    return app.diScope.qualityProfileController.setDefault(request, reply)
  })

  done()
}
