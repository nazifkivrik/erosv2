import type { FastifyPluginCallback } from 'fastify'

export const performerRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.get('/api/performers', async (request, reply) => {
    return app.diScope.performerController.list(request, reply)
  })

  app.get('/api/performers/:id', async (request, reply) => {
    return app.diScope.performerController.getById(request, reply)
  })

  app.post('/api/performers', async (request, reply) => {
    return app.diScope.performerController.create(request, reply)
  })

  app.put('/api/performers/:id', async (request, reply) => {
    return app.diScope.performerController.update(request, reply)
  })

  app.delete('/api/performers/:id', async (request, reply) => {
    return app.diScope.performerController.delete(request, reply)
  })

  done()
}
