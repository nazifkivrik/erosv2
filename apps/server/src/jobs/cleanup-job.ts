import type { JobDefinition, ProgressCallback } from './job-scheduler'
import type { JobLogsRepository } from '@/repositories/job-logs-repository'
import type { DownloadQueueRepository } from '@/repositories/download-queue-repository'
import type { SettingsRepository } from '@/repositories/settings-repository'
import type { DbType } from '@repo/database'
import { torrentGroups, downloadQueue } from '@repo/database'
import { eq, lt, and, isNull } from 'drizzle-orm'
import { JobType, JobLogStatus, DownloadStatus } from '@repo/database'

export interface CleanupJobDeps {
  jobLogsRepo: JobLogsRepository
  downloadQueueRepo: DownloadQueueRepository
  settingsRepo: SettingsRepository
  db: DbType
}

export function createCleanupJob(deps: CleanupJobDeps): JobDefinition {
  return {
    name: 'cleanup',
    cronExpression: '0 0 * * 0',
    enabled: true,
    handler: async (progress?: ProgressCallback): Promise<void> => {
      const log = await deps.jobLogsRepo.create({
        jobType: JobType.Cleanup,
        status: JobLogStatus.Running,
      })

      if (!log) {
        throw new Error('Failed to create job log entry')
      }

      try {
        // Total cleanup steps: 3 (job logs, downloads, orphaned groups)
        const totalSteps = 3

        // Update initial progress
        if (progress) {
          await progress(0, totalSteps)
        }

        const results: {
          jobLogsDeleted: number
          downloadsDeleted: number
          orphanedGroupsDeleted: number
        } = {
          jobLogsDeleted: 0,
          downloadsDeleted: 0,
          orphanedGroupsDeleted: 0,
        }

        // 1. Remove old job_logs (> 30 days)
        const jobLogsRetention = await getCleanupRetention(deps.settingsRepo, 'job_logs_retention_days', 30)
        results.jobLogsDeleted = await deps.jobLogsRepo.deleteOlderThan(jobLogsRetention)

        // Update progress after step 1
        if (progress) {
          await progress(1, totalSteps)
        }

        // 2. Remove completed download_queue items older than cleanup_days
        const downloadRetention = await getCleanupRetention(deps.settingsRepo, 'download_cleanup_days', 7)
        const completedCutoff = new Date()
        completedCutoff.setDate(completedCutoff.getDate() - downloadRetention)

        const completedItems = await deps.db
          .delete(downloadQueue)
          .where(
            and(
              eq(downloadQueue.status, DownloadStatus.Completed),
              lt(downloadQueue.completedAt, completedCutoff),
            ),
          )
          .returning()
        results.downloadsDeleted = completedItems.length

        // Also clean up organized items older than retention
        const organizedItems = await deps.db
          .delete(downloadQueue)
          .where(
            and(
              eq(downloadQueue.status, DownloadStatus.Organized),
              lt(downloadQueue.completedAt, completedCutoff),
            ),
          )
          .returning()
        results.downloadsDeleted += organizedItems.length

        // Update progress after step 2
        if (progress) {
          await progress(2, totalSteps)
        }

        // 3. Remove orphaned torrent groups
        // Groups with no scene link and no recent activity (older than 30 days)
        const groupCutoff = new Date()
        groupCutoff.setDate(groupCutoff.getDate() - 30)

        const orphanedGroups = await deps.db
          .select()
          .from(torrentGroups)
          .where(
            and(
              isNull(torrentGroups.sceneId),
              lt(torrentGroups.createdAt, groupCutoff),
            ),
          )

        for (const group of orphanedGroups) {
          await deps.db.delete(torrentGroups).where(eq(torrentGroups.id, group.id))
          results.orphanedGroupsDeleted++
        }

        // Update progress after step 3 (final)
        if (progress) {
          await progress(3, totalSteps)
        }

        const totalItems = results.jobLogsDeleted + results.downloadsDeleted + results.orphanedGroupsDeleted

        await deps.jobLogsRepo.update(log.id, {
          status: JobLogStatus.Completed,
          itemsProcessed: totalItems,
          itemsTotal: totalSteps,
          result: JSON.stringify(results),
          completedAt: new Date(),
        })
      } catch (error) {
        await deps.jobLogsRepo.update(log.id, {
          status: JobLogStatus.Failed,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          completedAt: new Date(),
        })
        throw error
      }
    },
  }
}

async function getCleanupRetention(
  settingsRepo: SettingsRepository,
  key: string,
  defaultValue: number,
): Promise<number> {
  const setting = await settingsRepo.findByKey(key)
  if (setting) {
    const value = parseInt(setting.value, 10)
    if (!isNaN(value) && value > 0) {
      return value
    }
  }
  return defaultValue
}
