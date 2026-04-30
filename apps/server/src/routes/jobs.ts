import type { FastifyPluginCallback } from 'fastify'

export const jobRoutes: FastifyPluginCallback = (app, _opts, done) => {
  // List all jobs with status
  app.get('/api/jobs', async (request, reply) => {
    return app.diScope.jobController.list(request, reply)
  })

  // Get a specific job's status
  app.get('/api/jobs/:name', async (request, reply) => {
    return app.diScope.jobController.getStatus(request, reply)
  })

  // Manually trigger a job to run now
  app.post('/api/jobs/:name/trigger', async (request, reply) => {
    return app.diScope.jobController.trigger(request, reply)
  })

  // Start a scheduled job
  app.post('/api/jobs/:name/start', async (request, reply) => {
    return app.diScope.jobController.start(request, reply)
  })

  // Stop a running scheduled job
  app.post('/api/jobs/:name/stop', async (request, reply) => {
    return app.diScope.jobController.stop(request, reply)
  })

  // Update job schedule (cron expression)
  app.put('/api/jobs/:name/schedule', async (request, reply) => {
    return app.diScope.jobController.updateSchedule(request, reply)
  })

  // Get job logs
  app.get('/api/jobs/:name/logs', async (request, reply) => {
    return app.diScope.jobController.logs(request, reply)
  })

  // Get all logs (general endpoint)
  app.get('/api/logs', async (request, reply) => {
    return app.diScope.jobController.allLogs(request, reply)
  })

  done()
}
