import { or, eq, sql } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { scenes, subscriptions, downloadQueue, jobLogs } from '@repo/database'
import type { SceneRepository } from '@/repositories/scene-repository'
import type { SubscriptionRepository } from '@/repositories/subscription-repository'
import type { DownloadQueueRepository } from '@/repositories/download-queue-repository'
import type { JobLogsRepository } from '@/repositories/job-logs-repository'

export interface DashboardStats {
  totalScenes: number
  activeSubscriptions: number
  activeDownloads: number
  systemStatus: 'healthy' | 'degraded' | 'unhealthy'
}

export interface ActiveDownload {
  id: number
  torrentName: string
  progress: number
  downloadSpeed: number
  eta: number
  status: string
}

export interface RecentActivity {
  id: number
  type: 'scene_added' | 'download_completed' | 'subscription_search' | 'metadata_enriched'
  message: string
  createdAt: number
}

export class DashboardService {
  constructor(
    private readonly sceneRepository: SceneRepository,
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly downloadQueueRepository: DownloadQueueRepository,
    private readonly jobLogsRepository: JobLogsRepository,
  ) {}

  async getStats(): Promise<DashboardStats> {
    // Count total scenes
    const sceneCountResult = await this.sceneRepository.getDb()
      .select({ count: sql<number>`count(*)` })
      .from(scenes)
    const totalScenes = Number(sceneCountResult[0]?.count ?? 0)

    // Count active subscriptions
    const activeSubscriptionCount = await this.subscriptionRepository.count(
      eq(subscriptions.status, 'active')
    )

    // Count active downloads (queued or downloading)
    const activeDownloadCount = await this.downloadQueueRepository.count(
      or(
        eq(downloadQueue.status, 'pending'),
        eq(downloadQueue.status, 'queued'),
        eq(downloadQueue.status, 'downloading')
      )
    )

    // Determine system status based on recent job logs
    const recentLogs = await this.jobLogsRepository.findRecent(5)
    let systemStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy'

    if (recentLogs.length > 0) {
      const hasFailedJob = recentLogs.some(log => log.status === 'failed')
      if (hasFailedJob) {
        systemStatus = 'degraded'
      }
    }

    return {
      totalScenes,
      activeSubscriptions: activeSubscriptionCount,
      activeDownloads: activeDownloadCount,
      systemStatus,
    }
  }

  async getActiveDownloads({ limit = 10 }: { limit?: number }): Promise<ActiveDownload[]> {
    const items = await this.downloadQueueRepository.findActive()
    return items.slice(0, limit).map(item => ({
      id: item.id,
      torrentName: item.torrentName,
      progress: item.progress,
      downloadSpeed: item.downloadSpeed,
      eta: item.eta,
      status: item.status,
    }))
  }

  async getRecentActivity({ limit = 20 }: { limit?: number }): Promise<RecentActivity[]> {
    const logs = await this.jobLogsRepository.findRecent(limit)

    return logs.map(log => {
      let type: RecentActivity['type']
      let message: string

      switch (log.jobType) {
        case 'subscription_search':
          type = 'subscription_search'
          message = `Search completed: ${log.itemsProcessed} items processed`
          break
        case 'torrent_monitor':
          type = 'download_completed'
          message = `Torrent monitor: ${log.itemsProcessed} items processed`
          break
        case 'metadata_refresh':
          type = 'metadata_enriched'
          message = `Metadata refreshed: ${log.itemsProcessed} items processed`
          break
        case 'cleanup':
          type = 'subscription_search'
          message = `Cleanup completed: ${log.itemsProcessed} items processed`
          break
        default:
          type = 'subscription_search'
          message = log.result ?? `Job ${log.jobType} ${log.status}`
      }

      return {
        id: log.id,
        type,
        message,
        createdAt: log.startedAt ? new Date(log.startedAt).getTime() : Date.now(),
      }
    })
  }
}