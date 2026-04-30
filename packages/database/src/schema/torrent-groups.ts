import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const TorrentGroupStatus = {
  Pending: 'pending',
  Selected: 'selected',
  Downloading: 'downloading',
  Completed: 'completed',
  Failed: 'failed',
} as const
export type TorrentGroupStatusValue = (typeof TorrentGroupStatus)[keyof typeof TorrentGroupStatus]

export const torrentGroups = sqliteTable('torrent_groups', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  normalizedTitle: text('normalized_title').notNull(),
  originalTitle: text('original_title').notNull(),
  sceneId: integer('scene_id'),
  subscriptionId: integer('subscription_id'),
  bestTorrentHash: text('best_torrent_hash'),
  memberCount: integer('member_count').notNull().default(1),
  sourceIndexers: text('source_indexers', { mode: 'json' }).$type<string[]>().notNull(),
  status: text('status').notNull().default('pending'),
  quality: text('quality'),
  source: text('source'),
  size: integer('size'),
  seeders: integer('seeders'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
})

export const torrentGroupMembers = sqliteTable('torrent_group_members', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  groupId: integer('group_id').notNull().references(() => torrentGroups.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  infoHash: text('info_hash').notNull(),
  magnetUri: text('magnet_uri'),
  size: integer('size').notNull(),
  seeders: integer('seeders').notNull().default(0),
  leechers: integer('leechers').notNull().default(0),
  indexer: text('indexer').notNull(),
  publishDate: text('publish_date'),
  downloadUrl: text('download_url'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
})

export type TorrentGroup = typeof torrentGroups.$inferSelect
export type NewTorrentGroup = typeof torrentGroups.$inferInsert
export type TorrentGroupMember = typeof torrentGroupMembers.$inferSelect
export type NewTorrentGroupMember = typeof torrentGroupMembers.$inferInsert
