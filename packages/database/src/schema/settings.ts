import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const SettingCategory = {
  General: 'general',
  Download: 'download',
  TorrentManagement: 'torrent_management',
  Ai: 'ai',
  FileManagement: 'file_management',
} as const
export type SettingCategoryValue = (typeof SettingCategory)[keyof typeof SettingCategory]

export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  category: text('category').notNull(),
  description: text('description'),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
})

export type Setting = typeof settings.$inferSelect
export type NewSetting = typeof settings.$inferInsert