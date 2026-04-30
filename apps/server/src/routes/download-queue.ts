import type { FastifyPluginCallback } from 'fastify'

export const downloadQueueRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.get('/api/downloads', async (request, reply) => {
    return app.diScope.downloadQueueController.list(request, reply)
  })

  app.get('/api/downloads/:id', async (request, reply) => {
    return app.diScope.downloadQueueController.getById(request, reply)
  })

  app.post('/api/downloads/:id/pause', async (request, reply) => {
    return app.diScope.downloadQueueController.pause(request, reply)
  })

  app.post('/api/downloads/:id/resume', async (request, reply) => {
    return app.diScope.downloadQueueController.resume(request, reply)
  })

  app.post('/api/downloads/:id/retry', async (request, reply) => {
    return app.diScope.downloadQueueController.retry(request, reply)
  })

  app.delete('/api/downloads/:id', async (request, reply) => {
    return app.diScope.downloadQueueController.remove(request, reply)
  })

  app.post('/api/downloads/bulk', async (request, reply) => {
    return app.diScope.downloadQueueController.bulkAction(request, reply)
  })

  done()
}
