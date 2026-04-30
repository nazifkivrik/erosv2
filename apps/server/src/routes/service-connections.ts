import type { FastifyPluginCallback } from 'fastify'

export const serviceConnectionsRoutes: FastifyPluginCallback = (app, _opts, done) => {
  // Pass the container to the controller so it can refresh adapters on mutations
  const controller = app.diScope.serviceConnectionController
  controller.setContainer(app.container)

  app.get('/api/service-connections', async (request, reply) => {
    return app.diScope.serviceConnectionController.list(request, reply)
  })

  app.get('/api/service-connections/:id', async (request, reply) => {
    return app.diScope.serviceConnectionController.getById(request, reply)
  })

  app.post('/api/service-connections', async (request, reply) => {
    return app.diScope.serviceConnectionController.create(request, reply)
  })

  app.put('/api/service-connections/:id', async (request, reply) => {
    return app.diScope.serviceConnectionController.update(request, reply)
  })

  app.delete('/api/service-connections/:id', async (request, reply) => {
    return app.diScope.serviceConnectionController.remove(request, reply)
  })

  app.post('/api/service-connections/test', async (request, reply) => {
    return app.diScope.serviceConnectionController.testConnection(request, reply)
  })

  done()
}
