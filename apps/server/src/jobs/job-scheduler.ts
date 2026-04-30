import cron from 'node-cron'
import type { JobLogsRepository } from '../repositories/job-logs-repository'

export type ProgressCallback = (itemsProcessed: number, itemsTotal: number) => Promise<void>

export interface JobDefinition {
  name: string
  cronExpression: string
  handler: (progress?: ProgressCallback) => Promise<void>
  enabled: boolean
  getCronExpression?: () => Promise<string>
}

export class JobScheduler {
  private jobs: Map<string, cron.ScheduledTask> = new Map()
  private definitions: Map<string, JobDefinition> = new Map()
  private runningJobs: Set<string> = new Set()
  private lastRunAt: Map<string, number> = new Map()
  private nextRunAt: Map<string, number> = new Map()
  private jobLogsRepository: JobLogsRepository | null = null

  setJobLogsRepository(repo: JobLogsRepository): void {
    this.jobLogsRepository = repo
  }

  registerJob(definition: JobDefinition): void {
    this.definitions.set(definition.name, definition)
    if (definition.enabled) {
      this.startJob(definition.name).catch((err) => {
        console.error(`Failed to start job ${definition.name}:`, err)
      })
    }
  }

  async startJob(name: string): Promise<void> {
    const def = this.definitions.get(name)
    if (!def) return
    this.stopJob(name)
    const cronExpr = def.getCronExpression ? await def.getCronExpression() : def.cronExpression
    const task = cron.schedule(cronExpr, async () => {
      this.runningJobs.add(name)
      this.lastRunAt.set(name, Date.now())
      try {
        const progressCallback = this.createProgressCallback(name)
        await def.handler(progressCallback)
      } catch (error) {
        console.error(`Job ${name} failed:`, error)
      } finally {
        this.runningJobs.delete(name)
      }
    })
    this.jobs.set(name, task)
  }

  stopJob(name: string): void {
    const task = this.jobs.get(name)
    if (task) {
      task.stop()
      this.jobs.delete(name)
      this.nextRunAt.delete(name)
    }
  }

  stopAll(): void {
    for (const [name] of this.jobs) {
      this.stopJob(name)
    }
  }

  async runNow(name: string): Promise<void> {
    if (this.runningJobs.has(name)) {
      return // Already running, skip
    }
    const def = this.definitions.get(name)
    if (!def) throw new Error(`Job ${name} not found`)
    this.runningJobs.add(name)
    this.lastRunAt.set(name, Date.now())
    try {
      const progressCallback = this.createProgressCallback(name)
      await def.handler(progressCallback)
    } finally {
      this.runningJobs.delete(name)
    }
  }

  private createProgressCallback(jobName: string): ProgressCallback {
    return async (itemsProcessed: number, itemsTotal: number): Promise<void> => {
      if (this.jobLogsRepository) {
        const runningLog = await this.jobLogsRepository.findRunningByType(jobName)
        if (runningLog) {
          await this.jobLogsRepository.update(runningLog.id, { itemsProcessed, itemsTotal })
        }
      }
    }
  }

  async updateProgress(jobName: string, itemsProcessed: number, itemsTotal: number): Promise<void> {
    if (this.jobLogsRepository) {
      const runningLog = await this.jobLogsRepository.findRunningByType(jobName)
      if (runningLog) {
        await this.jobLogsRepository.update(runningLog.id, { itemsProcessed, itemsTotal })
      }
    }
  }

  async getStatus(): Promise<Array<{
    id: string
    name: string
    status: 'idle' | 'running' | 'scheduled'
    lastRunAt: number | null
    nextRunAt: number | null
    progress: number
    message: string | null
  }>> {
    const results = []
    for (const [name, def] of this.definitions.entries()) {
      const isScheduled = this.jobs.has(name)
      const isRunning = this.runningJobs.has(name)
      const display = name
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')

      if (isRunning) {
        let progress = 1
        if (this.jobLogsRepository) {
          const runningLog = await this.jobLogsRepository.findRunningByType(name)
          if (runningLog && runningLog.itemsTotal > 0) {
            progress = runningLog.itemsProcessed / runningLog.itemsTotal
          }
        }
        results.push({
          id: name,
          name: display,
          status: 'running' as const,
          lastRunAt: this.lastRunAt.get(name) ?? null,
          nextRunAt: null,
          progress,
          message: 'Running...',
        })
      } else if (isScheduled && def.enabled) {
        results.push({
          id: name,
          name: display,
          status: 'scheduled' as const,
          lastRunAt: this.lastRunAt.get(name) ?? null,
          nextRunAt: null,
          progress: 0,
          message: null,
        })
      } else {
        results.push({
          id: name,
          name: display,
          status: 'idle' as const,
          lastRunAt: this.lastRunAt.get(name) ?? null,
          nextRunAt: null,
          progress: 0,
          message: null,
        })
      }
    }
    return results
  }

  isJobRegistered(name: string): boolean {
    return this.definitions.has(name)
  }

  isJobRunning(name: string): boolean {
    return this.runningJobs.has(name)
  }

  async updateCronExpression(name: string, newCronExpr: string): Promise<void> {
    const def = this.definitions.get(name)
    if (!def) throw new Error(`Job ${name} not found`)
    // Update the definition
    def.cronExpression = newCronExpr
    // If job is currently scheduled, restart it with new expression
    if (this.jobs.has(name)) {
      await this.startJob(name)
    }
  }
}
