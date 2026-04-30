export { JobScheduler, type JobDefinition } from './job-scheduler'
export { createSubscriptionSearchJob } from './subscription-search-job'
export { createTorrentMonitorJob, type TorrentMonitorJobDeps } from './torrent-monitor-job'
export { createMetadataRefreshJob, type MetadataRefreshJobDeps } from './metadata-refresh-job'
export { createCleanupJob, type CleanupJobDeps } from './cleanup-job'

import type { JobScheduler } from './job-scheduler'
import type { AppContainer } from '@/container'
import { createSubscriptionSearchJob } from './subscription-search-job'
import { createTorrentMonitorJob } from './torrent-monitor-job'
import { createMetadataRefreshJob } from './metadata-refresh-job'
import { createCleanupJob } from './cleanup-job'
import { NfoGenerator } from '@/services/nfo-generator'

export function registerAllJobs(scheduler: JobScheduler, container: AppContainer): void {
  // Register Subscription Search Job
  const subscriptionSearchJob = createSubscriptionSearchJob(
    container.subscriptionSearchOrchestrator,
    container.jobLogsRepository,
  )
  scheduler.registerJob(subscriptionSearchJob)

  // Register Torrent Monitor Job
  const nfoGenerator = new NfoGenerator()
  const torrentMonitorJob = createTorrentMonitorJob({
    downloadOrchestrator: container.downloadOrchestrator,
    jobLogsRepo: container.jobLogsRepository,
    fileOrganizer: container.fileOrganizer,
    enrichmentService: container.metadataEnrichmentService,
    nfoGenerator,
    sceneRepo: container.sceneRepository,
    db: container.db,
  })
  scheduler.registerJob(torrentMonitorJob)

  // Register Metadata Refresh Job
  const metadataRefreshJob = createMetadataRefreshJob({
    metadataEnrichmentService: container.metadataEnrichmentService,
    jobLogsRepo: container.jobLogsRepository,
    sceneRepository: container.sceneRepository,
    settingsRepository: container.settingsRepository,
    db: container.db,
  })
  scheduler.registerJob(metadataRefreshJob)

  // Register Cleanup Job
  const cleanupJob = createCleanupJob({
    jobLogsRepo: container.jobLogsRepository,
    downloadQueueRepo: container.downloadQueueRepository,
    settingsRepo: container.settingsRepository,
    db: container.db,
  })
  scheduler.registerJob(cleanupJob)
}
