import type { JobDefinition, ProgressCallback } from './job-scheduler'
import type { SubscriptionSearchOrchestrator } from '@/services/subscription-search-orchestrator'
import type { JobLogsRepository } from '@/repositories/job-logs-repository'
import { JobType, JobLogStatus } from '@repo/database'

export function createSubscriptionSearchJob(
  orchestrator: SubscriptionSearchOrchestrator,
  jobLogsRepo: JobLogsRepository,
): JobDefinition {
  return {
    name: 'subscription-search',
    cronExpression: '0 */6 * * *',
    enabled: true,
    handler: async (progress?: ProgressCallback): Promise<void> => {
      const log = await jobLogsRepo.create({
        jobType: JobType.SubscriptionSearch,
        status: JobLogStatus.Running,
      })

      if (!log) {
        throw new Error('Failed to create job log entry')
      }

      try {
        // Pass progress callback to orchestrator for incremental updates
        const results = await orchestrator.searchAll(progressCallbackToOrchestrator(progress))

        const totalSubscriptions = results.length
        const totalFound = results.reduce((sum, r) => sum + r.groupsFound, 0)
        const totalAdded = results.reduce((sum, r) => sum + r.groupsAdded, 0)
        const errors = results.flatMap((r) => r.errors)

        // Final progress update
        if (progress) {
          await progress(totalAdded, totalFound)
        }

        await jobLogsRepo.update(log.id, {
          status: errors.length > 0 ? JobLogStatus.CompletedWithErrors : JobLogStatus.Completed,
          itemsProcessed: totalAdded,
          itemsTotal: totalFound,
          result: JSON.stringify({ results, summary: { totalFound, totalAdded, totalSubscriptions, matchingMethod: results[0]?.matchingMethod ?? 'unknown' } }),
          errorMessage: errors.length > 0 ? errors.join('; ') : undefined,
          completedAt: new Date(),
        })
      } catch (error) {
        await jobLogsRepo.update(log.id, {
          status: JobLogStatus.Failed,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          completedAt: new Date(),
        })
        throw error
      }
    },
  }
}

// Helper to convert JobScheduler's ProgressCallback to orchestrator's format
function progressCallbackToOrchestrator(cb?: ProgressCallback): ((processed: number, total: number) => Promise<void>) | undefined {
  if (!cb) return undefined
  return async (processed: number, total: number) => {
    await cb(processed, total)
  }
}
