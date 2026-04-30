import { eq, and } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { qualityProfiles } from '@repo/database'
import { BaseRepository } from './base-repository'

export class QualityProfileRepository extends BaseRepository<typeof qualityProfiles> {
  constructor(db: DbType) {
    super(db, qualityProfiles)
  }

  async findByUserId(userId: number): Promise<(typeof qualityProfiles.$inferSelect)[]> {
    return this.db
      .select()
      .from(qualityProfiles)
      .where(eq(qualityProfiles.userId, userId))
  }

  async findDefault(userId: number): Promise<(typeof qualityProfiles.$inferSelect) | undefined> {
    const result = await this.db
      .select()
      .from(qualityProfiles)
      .where(and(eq(qualityProfiles.userId, userId), eq(qualityProfiles.isDefault, true)))
      .limit(1)
    return result[0]
  }

  async clearDefault(userId: number): Promise<void> {
    await this.db
      .update(qualityProfiles)
      .set({ isDefault: false })
      .where(and(eq(qualityProfiles.userId, userId), eq(qualityProfiles.isDefault, true)))
  }
}
