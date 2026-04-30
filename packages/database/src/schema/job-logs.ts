import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const JobLogStatus = {
  Running: 'running',
  Completed: 'completed',
  CompletedWithErrors: 'completed_with_errors',
  Failed: 'failed',
} as const
export type JobLogStatusValue = (typeof JobLogStatus)[keyof typeof JobLogStatus]

export const JobType = {
  SubscriptionSearch: 'subscription_search',
  TorrentMonitor: 'torrent_monitor',
  MetadataRefresh: 'metadata_refresh',
  Cleanup: 'cleanup',
} as const
export type JobTypeValue = (typeof JobType)[keyof typeof JobType]

export const jobLogs = sqliteTable('job_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  jobType: text('job_type').notNull(),
  status: text('status').notNull(),
  startedAt: integer('started_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  completedAt: integer('completed_at', { mode: 'timestamp' }),
  itemsProcessed: integer('items_processed').notNull().default(0),
  itemsTotal: integer('items_total').notNull().default(0),
  result: text('result'),
  errorMessage: text('error_message'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
})

export type JobLog = typeof jobLogs.$inferSelect
export type NewJobLog = typeof jobLogs.$inferInsert