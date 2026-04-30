import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const performers = sqliteTable('performers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  aliases: text('aliases', { mode: 'json' }).$type<string[]>(),
  bio: text('bio'),
  imageUrl: text('image_url'),
  birthDate: text('birth_date'),
  nationality: text('nationality'),
  ethnicity: text('ethnicity'),
  gender: text('gender'),
  height: integer('height'),
  weight: integer('weight'),
  measurements: text('measurements'),
  hairColor: text('hair_color'),
  eyeColor: text('eye_color'),
  externalIds: text('external_ids', { mode: 'json' }).$type<{ tpdb?: string; stashdb?: string }>(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
})

export type Performer = typeof performers.$inferSelect
export type NewPerformer = typeof performers.$inferInsert
