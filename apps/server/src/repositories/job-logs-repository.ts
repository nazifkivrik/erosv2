import { eq, desc, lt, and, gte, lte } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { jobLogs, type JobLog, type NewJobLog, JobType, JobLogStatus } from '@repo/database'

export class JobLogsRepository {
  constructor(private readonly db: DbType) {}

  async create(data: {
    jobType: string
    status: string
    itemsProcessed?: number
    itemsTotal?: number
    result?: string
    errorMessage?: string
  }): Promise<JobLog | undefined> {
    const [log] = await this.db.insert(jobLogs).values({
      jobType: data.jobType as typeof JobType[keyof typeof JobType],
      status: data.status as typeof JobLogStatus[keyof typeof JobLogStatus],
      itemsProcessed: data.itemsProcessed ?? 0,
      itemsTotal: data.itemsTotal ?? 0,
      result: data.result ?? null,
      errorMessage: data.errorMessage ?? null,
    }).returning()
    return log
  }

  async update(id: number, data: {
    status?: string
    itemsProcessed?: number
    itemsTotal?: number
    result?: string
    errorMessage?: string
    completedAt?: Date
  }): Promise<JobLog | undefined> {
    const [log] = await this.db.update(jobLogs).set({
      ...(data.status !== undefined && { status: data.status as typeof JobLogStatus[keyof typeof JobLogStatus] }),
      ...(data.itemsProcessed !== undefined && { itemsProcessed: data.itemsProcessed }),
      ...(data.itemsTotal !== undefined && { itemsTotal: data.itemsTotal }),
      ...(data.result !== undefined && { result: data.result }),
      ...(data.errorMessage !== undefined && { errorMessage: data.errorMessage }),
      ...(data.completedAt !== undefined && { completedAt: data.completedAt }),
    }).where(eq(jobLogs.id, id)).returning()
    return log
  }

  async findRecentByType(jobType: string, limit = 10): Promise<JobLog[]> {
    return this.db
      .select()
      .from(jobLogs)
      .where(eq(jobLogs.jobType, jobType as typeof JobType[keyof typeof JobType]))
      .orderBy(desc(jobLogs.startedAt))
      .limit(limit)
  }

  async findRecent(limit = 50): Promise<JobLog[]> {
    return this.db
      .select()
      .from(jobLogs)
      .orderBy(desc(jobLogs.startedAt))
      .limit(limit)
  }

  async findRecentFiltered(options: { 
    jobType?: string
    level?: string
    dateFrom?: Date
    dateTo?: Date
    limit?: number 
  }): Promise<JobLog[]> {
    const limit = options.limit ?? 50
    const conditions = []
    if (options.jobType) {
      conditions.push(eq(jobLogs.jobType, options.jobType as typeof JobType[keyof typeof JobType]))
    }
    if (options.level) {
      // Map level to status: error -> failed, info/warn -> completed/running
      if (options.level === 'error') {
        conditions.push(eq(jobLogs.status, 'failed'))
      }
      // info and warn don't have direct mapping in current schema, 
      // but we can still pass the filter and handle in controller
    }
    if (options.dateFrom) {
      conditions.push(gte(jobLogs.startedAt, options.dateFrom))
    }
    if (options.dateTo) {
      conditions.push(lte(jobLogs.startedAt, options.dateTo))
    }

    return this.db
      .select()
      .from(jobLogs)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(jobLogs.startedAt))
      .limit(limit)
  }

  async findRecentBalanced(options: {
    perTypeLimit?: number
    totalLimit?: number
    dateFrom?: Date
    dateTo?: Date
  }): Promise<JobLog[]> {
    const perTypeLimit = options.perTypeLimit ?? 20
    const totalLimit = options.totalLimit ?? 100

    const types = await this.db
      .selectDistinct({ jobType: jobLogs.jobType })
      .from(jobLogs)

    const allLogs: JobLog[] = []
    for (const { jobType } of types) {
      const conditions = [
        eq(jobLogs.jobType, jobType as typeof JobType[keyof typeof JobType])
      ]
      if (options.dateFrom) {
        conditions.push(gte(jobLogs.startedAt, options.dateFrom))
      }
      if (options.dateTo) {
        conditions.push(lte(jobLogs.startedAt, options.dateTo))
      }

      const logs = await this.db
        .select()
        .from(jobLogs)
        .where(and(...conditions))
        .orderBy(desc(jobLogs.startedAt))
        .limit(perTypeLimit)
      allLogs.push(...logs)
    }

    allLogs.sort((a, b) => {
      const aTime = a.startedAt instanceof Date ? a.startedAt.getTime() : 0
      const bTime = b.startedAt instanceof Date ? b.startedAt.getTime() : 0
      return bTime - aTime
    })

    return allLogs.slice(0, totalLimit)
  }

  async deleteOlderThan(days: number): Promise<number> {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - days)
    const result = await this.db.delete(jobLogs).where(lt(jobLogs.createdAt, cutoffDate)).returning()
    return result.length
  }

  async getLastRun(jobType: string): Promise<JobLog | undefined> {
    const logs = await this.db
      .select()
      .from(jobLogs)
      .where(eq(jobLogs.jobType, jobType as typeof JobType[keyof typeof JobType]))
      .orderBy(desc(jobLogs.startedAt))
      .limit(1)
    return logs[0]
  }

  async findRunningByType(jobType: string): Promise<JobLog | undefined> {
    const logs = await this.db
      .select()
      .from(jobLogs)
      .where(and(
        eq(jobLogs.jobType, jobType as typeof JobType[keyof typeof JobType]),
        eq(jobLogs.status, 'running')
      ))
      .orderBy(desc(jobLogs.startedAt))
      .limit(1)
    return logs[0]
  }

  async markStaleRunningAsFailed(): Promise<number> {
    const staleJobs = await this.db
      .select()
      .from(jobLogs)
      .where(eq(jobLogs.status, 'running'))

    if (staleJobs.length === 0) return 0

    const now = new Date()
    for (const job of staleJobs) {
      await this.db
        .update(jobLogs)
        .set({
          status: 'failed',
          errorMessage: 'Job interrupted — server restarted while running',
          completedAt: now,
        })
        .where(eq(jobLogs.id, job.id))
    }
    return staleJobs.length
  }
}
