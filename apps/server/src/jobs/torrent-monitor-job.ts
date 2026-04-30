import type { JobDefinition, ProgressCallback } from './job-scheduler'
import type { DownloadOrchestrator } from '@/services/download-orchestrator'
import type { FileOrganizer } from '@/services/file-organizer'
import type { JobLogsRepository } from '@/repositories/job-logs-repository'
import type { MetadataEnrichmentService } from '@/services/metadata-enrichment-service'
import type { NfoGenerator } from '@/services/nfo-generator'
import type { SceneRepository } from '@/repositories/scene-repository'
import type { DbType } from '@repo/database'
import { JobType, JobLogStatus } from '@repo/database'
import { scenes, downloadQueue } from '@repo/database'
import { eq, and, isNotNull } from 'drizzle-orm'
import pino from 'pino'

const logger = pino({ name: 'torrent-monitor' })

export interface TorrentMonitorJobDeps {
  downloadOrchestrator: DownloadOrchestrator
  jobLogsRepo: JobLogsRepository
  fileOrganizer: FileOrganizer
  enrichmentService: MetadataEnrichmentService
  nfoGenerator: NfoGenerator
  sceneRepo: SceneRepository
  db: DbType
}

export function createTorrentMonitorJob(deps: TorrentMonitorJobDeps): JobDefinition {
  return {
    name: 'torrent-monitor',
    cronExpression: '*/1 * * * *',
    enabled: true,
    handler: async (progress?: ProgressCallback): Promise<void> => {
      // Check if we need to log this run — skip if last run was identical "completed (0/0)" within 5 min
      const lastLog = await deps.jobLogsRepo.getLastRun(JobType.TorrentMonitor)
      const shouldLog = !lastLog
        || lastLog.status !== JobLogStatus.Completed
        || lastLog.errorMessage !== null
        || lastLog.itemsProcessed > 0
        || !lastLog.completedAt
        || (Date.now() - lastLog.completedAt.getTime() > 5 * 60 * 1000)

      if (!shouldLog) {
        await deps.downloadOrchestrator.updateProgress()
        logger.info('Torrent monitor sync complete (skipped logging, no changes)')
        return
      }

      const log = await deps.jobLogsRepo.create({
        jobType: JobType.TorrentMonitor,
        status: JobLogStatus.Running,
      })

      if (!log) {
        throw new Error('Failed to create job log entry')
      }

      try {
        // Initial progress update
        if (progress) {
          await progress(0, 1)
        }

        await deps.downloadOrchestrator.updateProgress()

        // Enrich completed scenes that weren't enriched during subscription search
        try {
          const pending = await deps.db
            .select({
              sceneId: downloadQueue.sceneId,
              torrentName: downloadQueue.torrentName,
            })
            .from(downloadQueue)
            .innerJoin(scenes, eq(scenes.id, downloadQueue.sceneId))
            .where(
              and(
                eq(scenes.status, 'discovered'),
                eq(downloadQueue.status, 'completed'),
                isNotNull(downloadQueue.sceneId)
              )
            )

          for (const item of pending) {
            if (!item.sceneId) continue
            try {
              logger.info({ sceneId: item.sceneId, torrentName: item.torrentName }, 'Enriching discovered scene with completed download')
              await deps.enrichmentService.enrichScene(item.sceneId, item.torrentName)
              const updated = await deps.sceneRepo.findWithRelations(item.sceneId)
              if (updated?.folderPath) {
                deps.nfoGenerator.generate(updated, { overwrite: false })
                logger.info({ sceneId: item.sceneId }, 'Post-download enrichment completed')
              } else {
                logger.warn({ sceneId: item.sceneId }, 'Post-download enrichment: no folder path set')
              }
            } catch (err) {
              logger.warn({ sceneId: item.sceneId, error: err }, 'Post-download enrichment failed for scene')
            }
          }
        } catch (error) {
          logger.warn({ error }, 'Post-download enrichment pipeline failed (non-fatal)')
        }

        // Organize completed downloads (move to scene folders)
        try {
          const organizeResult = await deps.fileOrganizer.organizeCompletedDownloads()
          logger.info({
            movedFiles: organizeResult.movedFiles,
            errors: organizeResult.errors,
            success: organizeResult.success,
          }, 'File organization result')
        } catch (error) {
          logger.warn({ error }, 'File organization failed (non-fatal)')
        }

        logger.info('Torrent monitor sync complete')

        // Progress complete
        if (progress) {
          await progress(1, 1)
        }

        await deps.jobLogsRepo.update(log.id, {
          status: JobLogStatus.Completed,
          itemsProcessed: 1,
          itemsTotal: 1,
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
