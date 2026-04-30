import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const Quality = { p2160: '2160p', p1080: '1080p', p720: '720p', p480: '480p', Any: 'any' } as const
export type QualityValue = (typeof Quality)[keyof typeof Quality]

export const Source = { BluRay: 'bluray', WebDL: 'webdl', WebRip: 'webrip', HDTV: 'hdtv', DVD: 'dvd', Any: 'any' } as const
export type SourceValue = (typeof Source)[keyof typeof Source]

export interface QualityPreference {
  quality: string
  source: string
  minSeeders: number
  maxSizeGB: number
  priority: number
}

export const qualityProfiles = sqliteTable('quality_profiles', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  userId: integer('user_id').notNull(),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
  preferences: text('preferences', { mode: 'json' }).$type<QualityPreference[]>().notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
})

export type QualityProfile = typeof qualityProfiles.$inferSelect
export type NewQualityProfile = typeof qualityProfiles.$inferInsert
