import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'
import { scenes } from './scenes'
import { studios } from './studios'

export const sceneStudios = sqliteTable('scene_studios', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sceneId: integer('scene_id').notNull().references(() => scenes.id, { onDelete: 'cascade' }),
  studioId: integer('studio_id').notNull().references(() => studios.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
}, (table) => ({
  uniqueSceneStudio: uniqueIndex('unique_scene_studio').on(table.sceneId, table.studioId),
}))

export type SceneStudio = typeof sceneStudios.$inferSelect
export type NewSceneStudio = typeof sceneStudios.$inferInsert
