import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'
import { scenes } from './scenes'
import { performers } from './performers'

export const scenePerformers = sqliteTable('scene_performers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sceneId: integer('scene_id').notNull().references(() => scenes.id, { onDelete: 'cascade' }),
  performerId: integer('performer_id').notNull().references(() => performers.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
}, (table) => ({
  uniqueScenePerformer: uniqueIndex('unique_scene_performer').on(table.sceneId, table.performerId),
}))

export type ScenePerformer = typeof scenePerformers.$inferSelect
export type NewScenePerformer = typeof scenePerformers.$inferInsert
