import type { FastifyPluginCallback } from 'fastify'

export const dashboardRoutes: FastifyPluginCallback = (_app, _opts, done) => {
  _app.get('/api/dashboard/stats', async (request, reply) => {
    return _app.diScope.dashboardController.stats(request, reply)
  })

  _app.get('/api/dashboard/active-downloads', async (request, reply) => {
    return _app.diScope.dashboardController.activeDownloads(request, reply)
  })

  _app.get('/api/dashboard/recent-activity', async (request, reply) => {
    return _app.diScope.dashboardController.recentActivity(request, reply)
  })

  done()
}