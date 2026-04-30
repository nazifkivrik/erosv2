import { eq } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { users } from '@repo/database'
import { BaseRepository } from './base-repository'

export class UserRepository extends BaseRepository<typeof users> {
  constructor(db: DbType) {
    super(db, users)
  }

  async findByUsername(username: string): Promise<(typeof users.$inferSelect) | undefined> {
    const result = await this.db.select().from(users).where(eq(users.username, username)).limit(1)
    return result[0]
  }

  async hasAdmin(): Promise<boolean> {
    const result = await this.db.select().from(users).where(eq(users.role, 'admin')).limit(1)
    return result.length > 0
  }
}