import { eq } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { serviceConnections } from '@repo/database'
import { BaseRepository } from './base-repository'

export class ServiceConnectionRepository extends BaseRepository<typeof serviceConnections> {
  constructor(db: DbType) {
    super(db, serviceConnections)
  }

  async findByType({ type }: { type: string }): Promise<ServiceConnection[]> {
    return this.db
      .select()
      .from(serviceConnections)
      .where(eq(serviceConnections.type, type))
  }

  async findActive(): Promise<ServiceConnection[]> {
    return this.db
      .select()
      .from(serviceConnections)
      .where(eq(serviceConnections.isActive, true))
  }

  async findByProvider({ provider }: { provider: string }): Promise<ServiceConnection[]> {
    return this.db
      .select()
      .from(serviceConnections)
      .where(eq(serviceConnections.provider, provider))
  }
}

export type ServiceConnection = typeof serviceConnections.$inferSelect