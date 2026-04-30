import type { FastifyPluginCallback } from 'fastify'

export const torrentBlacklistRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.get('/api/torrent-blacklist', async (request, reply) => {
    return app.diScope.torrentBlacklistController.list(request, reply)
  })

  app.delete('/api/torrent-blacklist/:id', async (request, reply) => {
    return app.diScope.torrentBlacklistController.remove(request, reply)
  })

  app.get('/api/torrent-blacklist/check', async (request, reply) => {
    return app.diScope.torrentBlacklistController.check(request, reply)
  })

  done()
}
