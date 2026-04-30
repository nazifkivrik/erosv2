import { eq, and, or } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { downloadQueue } from '@repo/database'
import { BaseRepository } from './base-repository'

export class DownloadQueueRepository extends BaseRepository<typeof downloadQueue> {
  constructor(db: DbType) {
    super(db, downloadQueue)
  }

  async findByInfoHash(infoHash: string): Promise<(typeof downloadQueue.$inferSelect) | undefined> {
    const result = await this.db
      .select()
      .from(downloadQueue)
      .where(eq(downloadQueue.infoHash, infoHash))
      .limit(1)
    return result[0]
  }

  async findByStatus(status: string): Promise<(typeof downloadQueue.$inferSelect)[]> {
    return this.db
      .select()
      .from(downloadQueue)
      .where(eq(downloadQueue.status, status))
  }

  async findActive(): Promise<(typeof downloadQueue.$inferSelect)[]> {
    // Returns items that are actively being processed (pending, queued, or downloading)
    return this.db
      .select()
      .from(downloadQueue)
      .where(
        or(
          eq(downloadQueue.status, 'pending'),
          eq(downloadQueue.status, 'queued'),
          eq(downloadQueue.status, 'downloading'),
        ),
      )
  }

  async findNotCompleted(): Promise<(typeof downloadQueue.$inferSelect)[]> {
    // Returns items that haven't reached a terminal state
    return this.db
      .select()
      .from(downloadQueue)
      .where(
        or(
          eq(downloadQueue.status, 'pending'),
          eq(downloadQueue.status, 'queued'),
          eq(downloadQueue.status, 'downloading'),
          eq(downloadQueue.status, 'paused'),
          eq(downloadQueue.status, 'failed'),
        ),
      )
  }
}
