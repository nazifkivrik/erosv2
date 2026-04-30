import type { FastifyInstance } from 'fastify'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod'
import type { AwilixContainer } from 'awilix'
import type { AppContainer } from './container'
import databasePlugin from './plugins/database'
import sessionPlugin from './plugins/session'
import { registerSetupMiddleware } from './middleware/setup'
import { registerAuthMiddleware } from './middleware/auth'
import { authRoutes } from './routes/auth'
import { settingsRoutes } from './routes/settings'
import { userRoutes } from './routes/users'
import { performerRoutes } from './routes/performers'
import { studioRoutes } from './routes/studios'
import { sceneRoutes } from './routes/scenes'
import { qualityProfileRoutes } from './routes/quality-profiles'
import { subscriptionRoutes } from './routes/subscriptions'
import { downloadQueueRoutes } from './routes/download-queue'
import { jobRoutes } from './routes/jobs'
import { dashboardRoutes } from './routes/dashboard'
import { serviceConnectionsRoutes } from './routes/service-connections'
import { discoveryRoutes } from './routes/discovery'
import { torrentBlacklistRoutes } from './routes/torrent-blacklist'
import { registerAllJobs } from './jobs'
import { getLogger } from './lib/logger'

export type App = FastifyInstance

declare module 'fastify' {
  interface FastifyInstance {
    diScope: AppContainer
    container: AwilixContainer<AppContainer>
  }
}

interface CreateAppOptions {
  container: AwilixContainer<AppContainer>
  logLevel?: string
}

/**
 * Creates and configures the Fastify application with Zod validation and CORS.
 */
const appLogger = getLogger('app')

export async function createApp({ container, logLevel = 'info' }: CreateAppOptions): Promise<App> {
  const app = Fastify({
    logger: process.env.NODE_ENV !== 'production'
      ? {
          level: logLevel,
          transport: {
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'SYS:standard',
              ignore: 'pid,hostname',
            },
          },
        }
      : { level: logLevel },
  })

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)

  await app.register(cors, {
    origin: process.env.NODE_ENV === 'production'
      ? ['http://localhost:3000', 'http://localhost:3001']
      : true,
  })

  // Decorate with the DI container so plugins and routes can resolve dependencies
  // Spread the cradle proxy into a plain object for Fastify's decorate
  const diScope = { ...container.cradle } as AppContainer
  app.decorate('diScope', diScope)
  app.decorate('container', container)

  // Wire up the database — decorates app.db, request.db, and registers onClose
  await app.register(databasePlugin)

  // Session middleware for request authentication state
  await app.register(sessionPlugin)

  // Auth routes for login, logout, session verification
  await app.register(authRoutes)

  // Settings and Users routes
  await app.register(settingsRoutes)
  await app.register(serviceConnectionsRoutes)
  await app.register(userRoutes)

  // Domain routes — Performer, Studio, Scene
  await app.register(performerRoutes)
  await app.register(studioRoutes)
  await app.register(sceneRoutes)

  // Quality Profiles, Subscriptions, and Download Queue routes
  await app.register(qualityProfileRoutes)
  await app.register(subscriptionRoutes)
  await app.register(downloadQueueRoutes)

  // Job routes
  await app.register(jobRoutes)

  // Dashboard routes
  await app.register(dashboardRoutes)

  // Discovery routes
  await app.register(discoveryRoutes)

  // Torrent blacklist routes
  await app.register(torrentBlacklistRoutes)

  // Register all background jobs with the scheduler
  const scheduler = container.cradle.jobScheduler
  registerAllJobs(scheduler, container.cradle as AppContainer)

  // Start all enabled jobs when app is ready
  app.addHook('onReady', async () => {
    appLogger.info('Starting background job scheduler...')
  })

  // Stop all jobs when app closes
  app.addHook('onClose', async () => {
    app.log.info('Stopping background job scheduler...')
    scheduler.stopAll()
  })

  // Setup check middleware (runs first)
  registerSetupMiddleware(app)

  // Auth guard middleware (runs second)
  registerAuthMiddleware(app)

  app.get('/api/health', async () => ({
    status: 'ok',
    timestamp: new Date().toISOString(),
  }))

  return app
}