import type { FastifyPluginCallback } from 'fastify'

export const sceneRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.get('/api/scenes', async (request, reply) => {
    return app.diScope.sceneController.list(request, reply)
  })

  app.get('/api/scenes/:id', async (request, reply) => {
    return app.diScope.sceneController.getById(request, reply)
  })

  // No POST — scenes are created via torrent group enrichment, not direct API calls
  app.put('/api/scenes/:id', async (request, reply) => {
    return app.diScope.sceneController.update(request, reply)
  })

  app.delete('/api/scenes/:id', async (request, reply) => {
    return app.diScope.sceneController.delete(request, reply)
  })

  done()
}
