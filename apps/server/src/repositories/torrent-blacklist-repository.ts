import { eq } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { torrentBlacklist } from '@repo/database'
import { BaseRepository } from './base-repository'

export class TorrentBlacklistRepository extends BaseRepository<typeof torrentBlacklist> {
  constructor(db: DbType) {
    super(db, torrentBlacklist)
  }

  async findByInfoHash(infoHash: string): Promise<(typeof torrentBlacklist.$inferSelect) | undefined> {
    const result = await this.db
      .select()
      .from(torrentBlacklist)
      .where(eq(torrentBlacklist.infoHash, infoHash))
      .limit(1)
    return result[0]
  }

  async findBySubscriptionId(subscriptionId: number): Promise<(typeof torrentBlacklist.$inferSelect)[]> {
    return this.db
      .select()
      .from(torrentBlacklist)
      .where(eq(torrentBlacklist.subscriptionId, subscriptionId))
  }

  async deleteByInfoHash(infoHash: string): Promise<boolean> {
    const result = await this.db
      .delete(torrentBlacklist)
      .where(eq(torrentBlacklist.infoHash, infoHash))
      .returning()
    return result.length > 0
  }

  async isBlacklisted(infoHash: string): Promise<boolean> {
    const result = await this.db
      .select({ id: torrentBlacklist.id })
      .from(torrentBlacklist)
      .where(eq(torrentBlacklist.infoHash, infoHash))
      .limit(1)
    return result.length > 0
  }
}
