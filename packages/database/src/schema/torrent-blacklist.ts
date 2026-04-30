import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const torrentBlacklist = sqliteTable('torrent_blacklist', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  infoHash: text('info_hash').notNull(),
  torrentName: text('torrent_name').notNull(),
  subscriptionId: integer('subscription_id'),
  reason: text('reason'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
})

export type TorrentBlacklistItem = typeof torrentBlacklist.$inferSelect
export type NewTorrentBlacklistItem = typeof torrentBlacklist.$inferInsert
