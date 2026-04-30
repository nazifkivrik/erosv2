import { eq, and } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { subscriptions } from '@repo/database'
import { BaseRepository } from './base-repository'

export class SubscriptionRepository extends BaseRepository<typeof subscriptions> {
  constructor(db: DbType) {
    super(db, subscriptions)
  }

  async findByUserId(userId: number): Promise<(typeof subscriptions.$inferSelect)[]> {
    return this.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
  }

  async findActive(): Promise<(typeof subscriptions.$inferSelect)[]> {
    return this.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.status, 'active'))
  }

  async findByPerformerId(performerId: number): Promise<(typeof subscriptions.$inferSelect) | undefined> {
    const result = await this.db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.performerId, performerId), eq(subscriptions.type, 'performer')))
      .limit(1)
    return result[0]
  }

  async findByStudioId(studioId: number): Promise<(typeof subscriptions.$inferSelect) | undefined> {
    const result = await this.db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.studioId, studioId), eq(subscriptions.type, 'studio')))
      .limit(1)
    return result[0]
  }
}
