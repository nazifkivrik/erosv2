import type { FastifyPluginCallback } from 'fastify'

export const discoveryRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.post('/api/discovery/search', async (request, reply) => {
    try {
      return await app.diScope.discoveryController.search(request, reply)
    } catch (error) {
      request.log.error({ err: error }, 'Discovery search failed')
      return reply.status(500).send({ success: false, error: (error as Error).message || 'Search failed' })
    }
  })

  app.post('/api/discovery/add-download', async (request, reply) => {
    return app.diScope.discoveryController.addDownload(request, reply)
  })

  app.post('/api/discovery/auto-relate', async (request, reply) => {
    return app.diScope.discoveryController.autoRelate(request, reply)
  })

  app.get('/api/discovery/performers', async (request, reply) => {
    return app.diScope.discoveryController.searchPerformers(request, reply)
  })

  app.get('/api/discovery/studios', async (request, reply) => {
    return app.diScope.discoveryController.searchStudios(request, reply)
  })

  done()
}