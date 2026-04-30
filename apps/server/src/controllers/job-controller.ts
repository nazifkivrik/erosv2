import type { FastifyRequest, FastifyReply } from 'fastify'
import type { JobScheduler } from '@/jobs/job-scheduler'
import type { JobLogsRepository } from '@/repositories/job-logs-repository'
import type { SettingsService } from '@/services/settings-service'

export class JobController {
  constructor(
    private readonly scheduler: JobScheduler,
    private readonly jobLogsRepo: JobLogsRepository,
    private readonly settingsService: SettingsService,
  ) {}

  async list(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const jobs = await this.scheduler.getStatus()
    return reply.send({ success: true, data: jobs })
  }

  async trigger(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { name } = request.params as { name: string }

    if (!this.scheduler.isJobRegistered(name)) {
      return reply.status(404).send({ success: false, error: `Job ${name} not found` })
    }

    // Fire and forget — run in background and return immediately
    this.scheduler.runNow(name).catch((error) => {
      console.error(`Background job ${name} failed:`, error)
    })

    return reply.code(202).send({ success: true, message: `Job ${name} triggered` })
  }

  async start(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { name } = request.params as { name: string }

    if (!this.scheduler.isJobRegistered(name)) {
      return reply.status(404).send({ success: false, error: `Job ${name} not found` })
    }

    this.scheduler.startJob(name)
    return reply.send({ success: true, message: `Job ${name} started` })
  }

  async stop(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { name } = request.params as { name: string }

    if (!this.scheduler.isJobRegistered(name)) {
      return reply.status(404).send({ success: false, error: `Job ${name} not found` })
    }

    this.scheduler.stopJob(name)
    return reply.send({ success: true, message: `Job ${name} stopped` })
  }

  async logs(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { name } = request.params as { name: string }
    const { limit = '20' } = request.query as { limit?: string }

    const jobTypeMap: Record<string, string> = {
      'subscription-search': 'subscription_search',
      'torrent-monitor': 'torrent_monitor',
      'metadata-refresh': 'metadata_refresh',
      'cleanup': 'cleanup',
    }

    const jobType = jobTypeMap[name]
    if (!jobType) {
      return reply.status(404).send({ success: false, error: `Unknown job: ${name}` })
    }

    const logs = await this.jobLogsRepo.findRecentByType(jobType, parseInt(limit, 10))
    return reply.send({ success: true, data: logs })
  }

  async getStatus(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { name } = request.params as { name: string }

    if (!this.scheduler.isJobRegistered(name)) {
      return reply.status(404).send({ success: false, error: `Job ${name} not found` })
    }

    const status = (await this.scheduler.getStatus()).find((j) => j.id === name)
    return reply.send({ success: true, data: status })
  }

  async updateSchedule(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { name } = request.params as { name: string }
    const { cron } = request.body as { cron: string }

    if (!cron || typeof cron !== 'string') {
      return reply.status(400).send({ success: false, error: 'Missing or invalid cron expression' })
    }

    // Validate basic cron format (5 fields)
    const cronParts = cron.trim().split(/\s+/)
    if (cronParts.length !== 5) {
      return reply.status(400).send({ success: false, error: 'Invalid cron expression: expected 5 fields' })
    }

    if (!this.scheduler.isJobRegistered(name)) {
      return reply.status(404).send({ success: false, error: `Job ${name} not found` })
    }

    // Map job name to settings key
    const keyMap: Record<string, string> = {
      'subscription-search': 'subscription_search_cron',
      'torrent-monitor': 'torrent_monitor_cron',
      'metadata-refresh': 'metadata_refresh_cron',
      'cleanup': 'cleanup_cron',
    }

    const settingsKey = keyMap[name]
    if (!settingsKey) {
      return reply.status(400).send({ success: false, error: `Unknown job: ${name}` })
    }

    // Persist to settings
    await this.settingsService.set(settingsKey, cron, 'general')

    // Update scheduler runtime
    await this.scheduler.updateCronExpression(name, cron)

    return reply.send({ success: true, message: `Schedule updated for ${name}` })
  }

  async allLogs(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { limit = '50', source, level, dateFrom, dateTo } = request.query as { 
      limit?: string
      source?: string
      level?: string
      dateFrom?: string
      dateTo?: string
    }
    const parsedLimit = parseInt(limit, 10)
    const parsedDateFrom = dateFrom ? new Date(dateFrom) : undefined
    const parsedDateTo = dateTo ? new Date(dateTo) : undefined

    const logs = source
      ? await this.jobLogsRepo.findRecentFiltered({ 
          jobType: source, 
          level: level || undefined,
          dateFrom: parsedDateFrom,
          dateTo: parsedDateTo,
          limit: parsedLimit 
        })
      : await this.jobLogsRepo.findRecentBalanced({ 
          perTypeLimit: 20, 
          totalLimit: parsedLimit,
          dateFrom: parsedDateFrom,
          dateTo: parsedDateTo,
        })

    const mappedLogs = logs.map((log) => {
      // Parse result JSON once
      let parsedResult: Record<string, unknown> | null = null
      if (log.result) {
        try {
          parsedResult = JSON.parse(log.result)
        } catch {
          parsedResult = null
        }
      }

      // Level mapping: derive from status + debug data presence
      // - failed → error
      // - completed with debug data → debug
      // - completed without debug data → info
      // - running → info
      let logLevel: 'info' | 'warn' | 'error' | 'debug' = 'info'
      if (log.status === 'failed') {
        logLevel = 'error'
      } else if (log.status === 'completed') {
        // Check if result has debug data (meaning log_level was 'debug')
        const results = parsedResult?.results as unknown[] | undefined
        const firstResultItem = results?.[0] as Record<string, unknown> | undefined
        const hasDebugData = firstResultItem != null && 'debug' in firstResultItem && firstResultItem.debug != null
        logLevel = hasDebugData ? 'debug' : 'info'
      } else if (log.status === 'running') {
        logLevel = 'info'
      }

      // Calculate duration
      const duration: number | null =
        log.completedAt && log.startedAt
          ? Math.round((log.completedAt.getTime() - log.startedAt.getTime()) / 1000)
          : null

      // Build smart message per job type
      let message: string
      if (log.jobType === 'subscription_search') {
        if (log.status === 'completed' && parsedResult?.summary) {
          const s = parsedResult.summary as { totalFound: number; totalAdded: number; matchingMethod?: string }
          const method = s.matchingMethod ?? 'unknown'
          if (method === 'llm') {
            message = `Subscription Search (LLM) — ${s.totalFound} candidate evaluated, ${s.totalAdded} selected`
          } else {
            message = `Subscription Search (${method}) — ${s.totalFound} groups found, ${s.totalAdded} added`
          }
        } else if (log.status === 'failed') {
          message = `Subscription Search failed — ${log.errorMessage ?? 'Unknown error'}`
        } else {
          message = `Subscription Search (${log.itemsProcessed}/${log.itemsTotal})`
        }
      } else if (log.jobType === 'torrent_monitor') {
        message = `Torrent Monitor check — ${log.itemsProcessed} active`
      } else {
        message = `${log.jobType.replace(/_/g, ' ')} ${log.status} (${log.itemsProcessed}/${log.itemsTotal})`
      }

      // Format source: replace underscores with spaces, title-case
      const source = log.jobType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

      return {
        id: log.id,
        jobType: log.jobType,
        status: log.status,
        level: logLevel,
        source,
        message,
        duration,
        itemsProcessed: log.itemsProcessed,
        itemsTotal: log.itemsTotal,
        errorMessage: log.errorMessage,
        result: parsedResult,
        startedAt: log.startedAt.toISOString(),
        completedAt: log.completedAt ? log.completedAt.toISOString() : null,
        createdAt: new Date(log.startedAt).getTime(),
      }
    })

    // Filter by level in-memory (level is derived from status)
    let mappedLogsResult = mappedLogs
    if (level && level !== 'all') {
      mappedLogsResult = mappedLogs.filter(log => log.level === level)
    }

    return reply.send({ success: true, data: mappedLogsResult })
  }
}
