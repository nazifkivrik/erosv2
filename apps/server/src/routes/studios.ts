import type { FastifyPluginCallback } from 'fastify'

export const studioRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.get('/api/studios', async (request, reply) => {
    return app.diScope.studioController.list(request, reply)
  })

  app.get('/api/studios/:id', async (request, reply) => {
    return app.diScope.studioController.getById(request, reply)
  })

  app.post('/api/studios', async (request, reply) => {
    return app.diScope.studioController.create(request, reply)
  })

  app.put('/api/studios/:id', async (request, reply) => {
    return app.diScope.studioController.update(request, reply)
  })

  app.delete('/api/studios/:id', async (request, reply) => {
    return app.diScope.studioController.delete(request, reply)
  })

  done()
}
