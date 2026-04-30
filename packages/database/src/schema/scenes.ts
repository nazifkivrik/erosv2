import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const SceneStatus = { Discovered: 'discovered', Enriched: 'enriched', Organized: 'organized' } as const
export type SceneStatusValue = (typeof SceneStatus)[keyof typeof SceneStatus]

export const scenes = sqliteTable('scenes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  date: text('date'),
  coverUrl: text('cover_url'),
  images: text('images', { mode: 'json' }).$type<string[]>(),
  duration: integer('duration'),
  nfoPath: text('nfo_path'),
  folderPath: text('folder_path'),
  status: text('status').notNull().default('discovered'),
  externalIds: text('external_ids', { mode: 'json' }).$type<{ tpdb?: string; stashdb?: string }>(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
})

export type Scene = typeof scenes.$inferSelect
export type NewScene = typeof scenes.$inferInsert
