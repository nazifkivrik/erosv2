import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const SubscriptionType = { Performer: 'performer', Studio: 'studio' } as const
export type SubscriptionTypeValue = (typeof SubscriptionType)[keyof typeof SubscriptionType]

export const SubscriptionStatus = { Active: 'active', Paused: 'paused' } as const
export type SubscriptionStatusValue = (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus]

export const subscriptions = sqliteTable('subscriptions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull(),
  type: text('type').notNull(),
  performerId: integer('performer_id'),
  studioId: integer('studio_id'),
  qualityProfileId: integer('quality_profile_id'),
  status: text('status').notNull().default('active'),
  lastSearchedAt: integer('last_searched_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
})

export type Subscription = typeof subscriptions.$inferSelect
export type NewSubscription = typeof subscriptions.$inferInsert
