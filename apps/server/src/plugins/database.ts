import type { FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import type { DbType } from '@repo/database'

declare module 'fastify' {
  interface FastifyInstance {
    db: DbType
  }
  interface FastifyRequest {
    db: DbType
  }
}

/**
 * Fastify plugin that wires the Drizzle DB instance into both the app and
 * every incoming request, and closes the underlying SQLite connection on
 * server shutdown.
 *
 * Depends on `app.diScope` being decorated with the Awilix container before
 * this plugin is registered (done in createApp).
 *
 * Uses fp (fastify-plugin) to ensure decorators are available in the parent
 * scope, avoiding encapsulation issues where middleware registered later
 * cannot access app.db.
 */
const databasePlugin: FastifyPluginAsync = async (app) => {
  const diScope = app.diScope

  const db = diScope.db
  const sqlite = diScope.sqlite

  // Make the Drizzle instance available on the app for plugin-level access
  app.decorate('db', db)

  // Initialise the request decorator; the onRequest hook fills it in
  app.decorateRequest('db')

  app.addHook('onRequest', async (request) => {
    request.db = db
  })

  // Gracefully close the raw SQLite connection when the server shuts down
  app.addHook('onClose', () => {
    sqlite.close()
    app.log.info('Database connection closed')
  })
}

export default fp(databasePlugin, { name: 'database' })
