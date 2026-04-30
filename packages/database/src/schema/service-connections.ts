import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const ServiceType = {
  TorrentClient: 'torrent_client',
  Indexer: 'indexer',
  MetadataProvider: 'metadata_provider',
} as const
export type ServiceTypeValue = (typeof ServiceType)[keyof typeof ServiceType]

export const serviceConnections = sqliteTable('service_connections', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  type: text('type').notNull(),
  provider: text('provider').notNull(),
  url: text('url').notNull(),
  apiKey: text('api_key'),
  username: text('username'),
  password: text('password'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  config: text('config', { mode: 'json' }).$type<Record<string, unknown>>(),
  lastTestedAt: integer('last_tested_at', { mode: 'timestamp' }),
  lastStatus: text('last_status'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
})

export type ServiceConnection = typeof serviceConnections.$inferSelect
export type NewServiceConnection = typeof serviceConnections.$inferInsert