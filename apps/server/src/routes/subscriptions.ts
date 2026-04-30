import type { FastifyPluginCallback } from 'fastify'

export const subscriptionRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.get('/api/subscriptions', async (request, reply) => {
    return app.diScope.subscriptionController.list(request, reply)
  })

  app.get('/api/subscriptions/:id', async (request, reply) => {
    return app.diScope.subscriptionController.getById(request, reply)
  })

  app.post('/api/subscriptions', async (request, reply) => {
    return app.diScope.subscriptionController.create(request, reply)
  })

  app.put('/api/subscriptions/:id', async (request, reply) => {
    return app.diScope.subscriptionController.update(request, reply)
  })

  app.delete('/api/subscriptions/:id', async (request, reply) => {
    return app.diScope.subscriptionController.delete(request, reply)
  })

  app.post('/api/subscriptions/:id/pause', async (request, reply) => {
    return app.diScope.subscriptionController.pause(request, reply)
  })

  app.post('/api/subscriptions/:id/resume', async (request, reply) => {
    return app.diScope.subscriptionController.resume(request, reply)
  })

  app.get('/api/subscriptions/:id/torrent-groups', async (request, reply) => {
    return app.diScope.subscriptionController.getTorrentGroups(request, reply)
  })

  app.get('/api/subscriptions/:id/scenes', async (request, reply) => {
    return app.diScope.subscriptionController.getScenes(request, reply)
  })

  app.get('/api/subscriptions/:id/blacklist', async (request, reply) => {
    return app.diScope.subscriptionController.getBlacklist(request, reply)
  })

  done()
}
