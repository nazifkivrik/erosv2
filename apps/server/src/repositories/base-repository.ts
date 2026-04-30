import { eq, sql, type SQL } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { DbType } from '@repo/database'

export abstract class BaseRepository<T extends SQLiteTable> {
  constructor(
    protected db: DbType,
    protected table: T
  ) {}

  getDb(): DbType {
    return this.db
  }

  // Helper to access .id on the table since TypeScript can't infer the generic has 'id'
  protected get tableId() {
    return (this.table as Record<string, unknown>).id as any
  }

  async findById(id: number): Promise<T['$inferSelect'] | undefined> {
    const result = await this.db.select().from(this.table).where(eq(this.tableId, id)).limit(1)
    return result[0] as T['$inferSelect'] | undefined
  }

  async findAll(): Promise<T['$inferSelect'][]> {
    return this.db.select().from(this.table) as Promise<T['$inferSelect'][]>
  }

  async findPaginated({ page, limit, where }: {
    page: number
    limit: number
    where?: SQL
  }): Promise<{ data: T['$inferSelect'][]; total: number }> {
    const offset = (page - 1) * limit
    
    const countResult = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(this.table)
      .where(where)
    const total = countResult[0]?.count ?? 0
    
    const data = await this.db
      .select()
      .from(this.table)
      .where(where)
      .limit(limit)
      .offset(offset)
    
    return { data: data as T['$inferSelect'][], total }
  }

  async create(data: T['$inferInsert']): Promise<T['$inferSelect']> {
    const result = await this.db.insert(this.table).values(data as any).returning()
    return result[0] as T['$inferSelect']
  }

  async update(id: number, data: Partial<T['$inferInsert']>): Promise<T['$inferSelect'] | undefined> {
    const result = await this.db
      .update(this.table)
      .set(data as any)
      .where(eq(this.tableId, id))
      .returning()
    return result[0] as T['$inferSelect'] | undefined
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.db
      .delete(this.table)
      .where(eq(this.tableId, id))
      .returning()
    return result.length > 0
  }

  async exists(id: number): Promise<boolean> {
    const result = await this.db
      .select({ id: this.tableId })
      .from(this.table)
      .where(eq(this.tableId, id))
      .limit(1)
    return result.length > 0
  }

  async count(where?: SQL): Promise<number> {
    const result = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(this.table)
      .where(where)
    return Number(result[0]?.count ?? 0)
  }
}
