import type { JobDefinition, ProgressCallback } from './job-scheduler'
import type { MetadataEnrichmentService } from '@/services/metadata-enrichment-service'
import type { JobLogsRepository } from '@/repositories/job-logs-repository'
import type { SceneRepository } from '@/repositories/scene-repository'
import type { SettingsRepository } from '@/repositories/settings-repository'
import type { DbType } from '@repo/database'
import { scenes } from '@repo/database'
import { eq } from 'drizzle-orm'
import { JobType, JobLogStatus, SceneStatus } from '@repo/database'
import pino from 'pino'

const logger = pino({ name: 'metadata-refresh' })

export interface MetadataRefreshJobDeps {
  metadataEnrichmentService: MetadataEnrichmentService
  jobLogsRepo: JobLogsRepository
  sceneRepository: SceneRepository
  settingsRepository: SettingsRepository
  db: DbType
}

const DEFAULT_CRON = '0 3 * * *'
const SCENE_LIMIT = 50

async function getCronExpression(settingsRepo: SettingsRepository): Promise<string> {
  const setting = await settingsRepo.findByKey('metadata_refresh_cron')
  return setting?.value ?? DEFAULT_CRON
}

export function createMetadataRefreshJob(deps: MetadataRefreshJobDeps): JobDefinition {
  return {
    name: 'metadata-refresh',
    cronExpression: '0 3 * * *', // overridden at runtime via settings
    enabled: true,
    handler: async (progress?: ProgressCallback): Promise<void> => {
      const cronExpression = await getCronExpression(deps.settingsRepository)
      const log = await deps.jobLogsRepo.create({
        jobType: JobType.MetadataRefresh,
        status: JobLogStatus.Running,
      })

      if (!log) {
        throw new Error('Failed to create job log entry')
      }

      try {
        // Get scenes with 'discovered' status (not yet enriched)
        const discoveredScenes = await deps.db
          .select()
          .from(scenes)
          .where(eq(scenes.status, SceneStatus.Discovered))
          .limit(SCENE_LIMIT)

        const totalScenes = discoveredScenes.length

        // Update initial progress
        if (progress) {
          await progress(0, totalScenes)
        }

        let processed = 0
        let enriched = 0
        let errors: string[] = []

        for (const scene of discoveredScenes) {
          try {
            const result = await deps.metadataEnrichmentService.enrichScene(scene.id, scene.title)

            if (result.matchedProvider !== 'none') {
              enriched++
              processed++
            }
            // If matchedProvider is 'none', the service did not find metadata — do not update status
          } catch (error) {
            errors.push(`Scene ${scene.id}: ${error instanceof Error ? error.message : 'Unknown error'}`)
          }

          // Update progress after each scene
          processed++
          if (progress) {
            await progress(processed, totalScenes)
          }
        }

        const status = errors.length > 0 ? JobLogStatus.CompletedWithErrors : JobLogStatus.Completed

        await deps.jobLogsRepo.update(log.id, {
          status,
          itemsProcessed: processed,
          itemsTotal: totalScenes,
          result: JSON.stringify({ enriched, processed, totalDiscovered: totalScenes }),
          errorMessage: errors.length > 0 ? errors.join('; ') : undefined,
          completedAt: new Date(),
        })

        logger.info({ enriched, processed, totalDiscovered: totalScenes }, 'Metadata refresh complete')

        // TODO: Scenes with 'discovered' status that never match will be retried indefinitely.
        // Consider adding an enrichmentAttempts counter to the scenes table and skipping
        // scenes after 3 failed attempts.
      } catch (error) {
        await deps.jobLogsRepo.update(log.id, {
          status: JobLogStatus.Failed,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          completedAt: new Date(),
        })
        throw error
      }
    },
    getCronExpression: async (): Promise<string> => getCronExpression(deps.settingsRepository),
  }
}
