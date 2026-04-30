import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const DownloadStatus = {
  Pending: 'pending',
  Queued: 'queued',
  Downloading: 'downloading',
  Completed: 'completed',
  Organized: 'organized',
  Failed: 'failed',
  Paused: 'paused',
  Seeding: 'seeding',
} as const
export type DownloadStatusValue = (typeof DownloadStatus)[keyof typeof DownloadStatus]

export const downloadQueue = sqliteTable('download_queue', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  torrentGroupId: integer('torrent_group_id'),
  sceneId: integer('scene_id'),
  subscriptionId: integer('subscription_id'),
  infoHash: text('info_hash').notNull().unique(),
  torrentName: text('torrent_name').notNull(),
  magnetUri: text('magnet_uri'),
  savePath: text('save_path'),
  fileSize: integer('file_size'),
  progress: real('progress').notNull().default(0),
  downloadSpeed: integer('download_speed').notNull().default(0),
  uploadSpeed: integer('upload_speed').notNull().default(0),
  eta: integer('eta').notNull().default(0),
  status: text('status').notNull().default('pending'),
  errorMessage: text('error_message'),
  retryCount: integer('retry_count').notNull().default(0),
  maxRetries: integer('max_retries').notNull().default(3),
  addedAt: integer('added_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  startedAt: integer('started_at', { mode: 'timestamp' }),
  completedAt: integer('completed_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
})

export type DownloadQueueItem = typeof downloadQueue.$inferSelect
export type NewDownloadQueueItem = typeof downloadQueue.$inferInsert
