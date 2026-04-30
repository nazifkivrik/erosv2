import { eq } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { settings } from '@repo/database'

export class SettingsRepository {
  constructor(private readonly db: DbType) {}

  async findByKey(key: string): Promise<(typeof settings.$inferSelect) | undefined> {
    const result = await this.db.select().from(settings).where(eq(settings.key, key)).limit(1)
    return result[0]
  }

  async findByCategory(category: string): Promise<(typeof settings.$inferSelect)[]> {
    return this.db.select().from(settings).where(eq(settings.category, category))
  }

  async findAll(): Promise<(typeof settings.$inferSelect)[]> {
    return this.db.select().from(settings)
  }

  async upsert({
    key,
    value,
    category,
    description,
  }: {
    key: string
    value: string
    category: string
    description?: string
  }): Promise<typeof settings.$inferSelect | undefined> {
    const existing = await this.findByKey(key)
    if (existing) {
      const result = await this.db
        .update(settings)
        .set({ value, description, updatedAt: new Date() })
        .where(eq(settings.key, key))
        .returning()
      return result[0]
    }
    const result = await this.db
      .insert(settings)
      .values({ key, value, category, description })
      .returning()
    return result[0]
  }

  async deleteByKey(key: string): Promise<boolean> {
    const result = await this.db.delete(settings).where(eq(settings.key, key)).returning()
    return result.length > 0
  }

  async upsertBulk(
    items: Array<{ key: string; value: string; category: string; description?: string }>,
  ): Promise<void> {
    for (const item of items) {
      await this.upsert(item)
    }
  }
}