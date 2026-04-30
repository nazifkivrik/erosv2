import { createContainer as awilixCreate, InjectionMode, asValue } from 'awilix'
import type { AwilixContainer } from 'awilix'
import { createDatabase, seedDatabase, seedQualityProfiles, runMigrations } from '@repo/database'
import type { DbType } from '@repo/database'
import type { Database } from 'better-sqlite3'
import { AuthService } from './services/auth-service'
import { AuthController } from './controllers/auth-controller'
import { SettingsRepository } from './repositories/settings-repository'
import { SettingsService } from './services/settings-service'
import { SettingsController } from './controllers/settings-controller'
import { UserRepository } from './repositories/user-repository'
import { UserService } from './services/user-service'
import { UserController } from './controllers/user-controller'
import { PerformerRepository } from './repositories/performer-repository'
import { PerformerService } from './services/performer-service'
import { PerformerController } from './controllers/performer-controller'
import { StudioRepository } from './repositories/studio-repository'
import { StudioService } from './services/studio-service'
import { StudioController } from './controllers/studio-controller'
import { SceneRepository } from './repositories/scene-repository'
import { SceneService } from './services/scene-service'
import { SceneController } from './controllers/scene-controller'
import { JobScheduler } from './jobs/job-scheduler'
import { JobLogsRepository } from './repositories/job-logs-repository'
import { JobController } from './controllers/job-controller'
import { SubscriptionRepository } from './repositories/subscription-repository'
import { DownloadQueueRepository } from './repositories/download-queue-repository'
import { QualityProfileRepository } from './repositories/quality-profile-repository'
import { SubscriptionSearchOrchestrator } from './services/subscription-search-orchestrator'
import { DownloadOrchestrator } from './services/download-orchestrator'
import { MetadataEnrichmentService } from './services/metadata-enrichment-service'
import { SubscriptionService } from './services/subscription-service'
import { SubscriptionController } from './controllers/subscription-controller'
import { QualityProfileService } from './services/quality-profile-service'
import { QualityProfileController } from './controllers/quality-profile-controller'
import { DownloadQueueService } from './services/download-queue-service'
import { DownloadQueueController } from './controllers/download-queue-controller'
import { DashboardService } from './services/dashboard-service'
import { DashboardController } from './controllers/dashboard-controller'
import { ServiceConnectionRepository } from './repositories/service-connection-repository'
import { ServiceConnectionService } from './services/service-connection-service'
import { ServiceConnectionController } from './controllers/service-connection-controller'
import { createAdaptersFromConnections } from './adapters/adapter-factory'
import { createLlmTitleMatcher } from './services/llm-title-matcher'
import type { LlmTitleMatcher } from './services/llm-title-matcher'
import { DiscoveryService } from './services/discovery-service'
import { FileOrganizer } from './services/file-organizer'
import { DiscoveryController } from './controllers/discovery-controller'
import { TorrentBlacklistRepository } from './repositories/torrent-blacklist-repository'
import { TorrentBlacklistService } from './services/torrent-blacklist-service'
import { TorrentBlacklistController } from './controllers/torrent-blacklist-controller'
import type { QBittorrentAdapter as QBittorrentAdapterType } from './adapters/qbittorrent-adapter'
import type { ProwlarrAdapter as ProwlarrAdapterType } from './adapters/prowlarr-adapter'
import type { TPDBAdapter as TPDBAdapterType } from './adapters/tpdb-adapter'
import type { StashDBAdapter as StashDBAdapterType } from './adapters/stashdb-adapter'
import { AdapterProvider } from './adapters/adapter-provider'

export interface AppContainer {
  db: DbType
  sqlite: Database
  adapterProvider: AdapterProvider
  authService: AuthService
  authController: AuthController
  settingsRepository: SettingsRepository
  settingsService: SettingsService
  settingsController: SettingsController
  userRepository: UserRepository
  userService: UserService
  userController: UserController
  performerRepository: PerformerRepository
  performerService: PerformerService
  performerController: PerformerController
  studioRepository: StudioRepository
  studioService: StudioService
  studioController: StudioController
  sceneRepository: SceneRepository
  sceneService: SceneService
  sceneController: SceneController
  jobScheduler: JobScheduler
  jobLogsRepository: JobLogsRepository
  jobController: JobController
  subscriptionRepository: SubscriptionRepository
  subscriptionService: SubscriptionService
  subscriptionController: SubscriptionController
  qualityProfileRepository: QualityProfileRepository
  qualityProfileService: QualityProfileService
  qualityProfileController: QualityProfileController
  downloadQueueRepository: DownloadQueueRepository
  downloadQueueService: DownloadQueueService
  downloadQueueController: DownloadQueueController
  dashboardService: DashboardService
  dashboardController: DashboardController
  subscriptionSearchOrchestrator: SubscriptionSearchOrchestrator
  downloadOrchestrator: DownloadOrchestrator
  metadataEnrichmentService: MetadataEnrichmentService
  qbitAdapter: QBittorrentAdapterType | null
  prowlarrAdapter: ProwlarrAdapterType | null
  tpdbAdapter: TPDBAdapterType | null
  stashdbAdapter: StashDBAdapterType | null
  serviceConnectionRepository: ServiceConnectionRepository
  serviceConnectionService: ServiceConnectionService
  serviceConnectionController: ServiceConnectionController
  discoveryService: DiscoveryService
  discoveryController: DiscoveryController
torrentBlacklistRepository: TorrentBlacklistRepository
  torrentBlacklistService: TorrentBlacklistService
  torrentBlacklistController: TorrentBlacklistController
  llmTitleMatcher: LlmTitleMatcher
  fileOrganizer: FileOrganizer
}

interface CreateContainerOptions {
  dbPath: string
}

/**
 * Creates the Awilix dependency injection container with database configuration.
 */
export async function createContainer({ dbPath }: CreateContainerOptions): Promise<AwilixContainer<AppContainer>> {
  const container = awilixCreate<AppContainer>({
    injectionMode: InjectionMode.PROXY,
  })

  const { db, sqlite } = createDatabase(dbPath)

  runMigrations(sqlite)
  seedDatabase(db)
  seedQualityProfiles(db)

  // Manually instantiate all repositories, services, and controllers
  const settingsRepository = new SettingsRepository(db)
  const settingsService = new SettingsService(settingsRepository)
  const settingsController = new SettingsController(settingsService)

  const userRepository = new UserRepository(db)
  const userService = new UserService(userRepository)
  const userController = new UserController(userService)

  const performerRepository = new PerformerRepository(db)

  const studioRepository = new StudioRepository(db)
  const studioService = new StudioService(studioRepository)
  const studioController = new StudioController(studioService)

  const sceneRepository = new SceneRepository(db)
  const sceneService = new SceneService(sceneRepository)
  const sceneController = new SceneController(sceneService)

  // Job-related repositories
  const jobLogsRepository = new JobLogsRepository(db)
  const subscriptionRepository = new SubscriptionRepository(db)
  const downloadQueueRepository = new DownloadQueueRepository(db)

  // Create service connection repository, service, and controller
  const serviceConnectionRepository = new ServiceConnectionRepository(db)
  const serviceConnectionService = new ServiceConnectionService(serviceConnectionRepository)
  const serviceConnectionController = new ServiceConnectionController(serviceConnectionService)

  // Create adapter provider early so services can receive it in constructors
  const adapterProvider = new AdapterProvider()

  // Load active service connections and create adapters
  const activeConnections = await serviceConnectionRepository.findActive()
  const {
    qbitAdapter,
    prowlarrAdapter,
    tpdbAdapter,
    stashdbAdapter,
  } = createAdaptersFromConnections({ connections: activeConnections })

  // Initialize adapter provider with the initial adapters
  adapterProvider.update({ qbitAdapter, prowlarrAdapter, tpdbAdapter, stashdbAdapter })

  // Create performer service with adapter provider for external ID enrichment
  const performerService = new PerformerService(performerRepository, adapterProvider)
  const performerController = new PerformerController(performerService)

  // Create discovery service and controller
  const discoveryService = new DiscoveryService(
    adapterProvider,
    downloadQueueRepository,
    sceneRepository,
  )
  const discoveryController = new DiscoveryController(discoveryService)

  // Create torrent blacklist service and controller (before orchestrators that depend on it)
  const torrentBlacklistRepository = new TorrentBlacklistRepository(db)
  const torrentBlacklistService = new TorrentBlacklistService(torrentBlacklistRepository)
  const torrentBlacklistController = new TorrentBlacklistController(torrentBlacklistService)

  // Create LLM title matcher
  const llmTitleMatcher = createLlmTitleMatcher(settingsRepository)

  // Create orchestrators with adapter provider (gracefully null if no connections exist)
  const metadataEnrichmentService = new MetadataEnrichmentService(
    db,
    adapterProvider,
    sceneRepository,
    settingsRepository,
  )

  const subscriptionSearchOrchestrator = new SubscriptionSearchOrchestrator(
    db,
    adapterProvider,
    subscriptionRepository,
    downloadQueueRepository,
    sceneRepository,
    settingsRepository,
    torrentBlacklistService,
    metadataEnrichmentService,
    llmTitleMatcher,
  )

  const downloadOrchestrator = new DownloadOrchestrator(db, adapterProvider, downloadQueueRepository, torrentBlacklistService)

  // File organizer for moving completed torrents to scene folders
  const fileOrganizer = new FileOrganizer(db, qbitAdapter, sceneRepository, settingsRepository)

  // Create job scheduler and controller
  const authService = new AuthService(db)
  const jobScheduler = new JobScheduler()
  jobScheduler.setJobLogsRepository(jobLogsRepository)

  // Clean up zombie jobs from previous server instance
  const staleCount = await jobLogsRepository.markStaleRunningAsFailed()
  if (staleCount > 0) {
    console.log(`[startup] Marked ${staleCount} stale running job(s) as failed`)
  }

  const jobController = new JobController(jobScheduler, jobLogsRepository, settingsService)

  // Create subscription service and controller
  const subscriptionService = new SubscriptionService(
    subscriptionRepository,
    db,
    adapterProvider,
    performerRepository,
    studioRepository,
  )
  const subscriptionController = new SubscriptionController(subscriptionService, torrentBlacklistService)

  // Create quality profile repository, service and controller
  const qualityProfileRepository = new QualityProfileRepository(db)
  const qualityProfileService = new QualityProfileService(qualityProfileRepository)
  const qualityProfileController = new QualityProfileController(qualityProfileService)

  // Create download queue service and controller
  const downloadQueueService = new DownloadQueueService(downloadQueueRepository)
  const downloadQueueController = new DownloadQueueController(downloadQueueService, downloadOrchestrator)

  // Create dashboard service and controller
  const dashboardService = new DashboardService(
    sceneRepository,
    subscriptionRepository,
    downloadQueueRepository,
    jobLogsRepository,
  )
  const dashboardController = new DashboardController(dashboardService)

  // Register everything as manually-instantiated values
  container.register({
    db: asValue(db),
    sqlite: asValue(sqlite),
    adapterProvider: asValue(adapterProvider),
    authService: asValue(authService),
    authController: asValue(new AuthController(authService)),
    settingsRepository: asValue(settingsRepository),
    settingsService: asValue(settingsService),
    settingsController: asValue(settingsController),
    userRepository: asValue(userRepository),
    userService: asValue(userService),
    userController: asValue(userController),
    performerRepository: asValue(performerRepository),
    performerService: asValue(performerService),
    performerController: asValue(performerController),
    studioRepository: asValue(studioRepository),
    studioService: asValue(studioService),
    studioController: asValue(studioController),
    sceneRepository: asValue(sceneRepository),
    sceneService: asValue(sceneService),
    sceneController: asValue(sceneController),
    jobScheduler: asValue(jobScheduler),
    jobLogsRepository: asValue(jobLogsRepository),
    jobController: asValue(jobController),
    subscriptionRepository: asValue(subscriptionRepository),
    subscriptionService: asValue(subscriptionService),
    subscriptionController: asValue(subscriptionController),
    qualityProfileRepository: asValue(qualityProfileRepository),
    qualityProfileService: asValue(qualityProfileService),
    qualityProfileController: asValue(qualityProfileController),
    downloadQueueRepository: asValue(downloadQueueRepository),
    downloadQueueService: asValue(downloadQueueService),
    downloadQueueController: asValue(downloadQueueController),
    dashboardService: asValue(dashboardService),
    dashboardController: asValue(dashboardController),
    subscriptionSearchOrchestrator: asValue(subscriptionSearchOrchestrator),
    downloadOrchestrator: asValue(downloadOrchestrator),
    metadataEnrichmentService: asValue(metadataEnrichmentService),
    qbitAdapter: asValue(qbitAdapter),
    prowlarrAdapter: asValue(prowlarrAdapter),
    tpdbAdapter: asValue(tpdbAdapter),
    stashdbAdapter: asValue(stashdbAdapter),
    serviceConnectionRepository: asValue(serviceConnectionRepository),
    serviceConnectionService: asValue(serviceConnectionService),
    serviceConnectionController: asValue(serviceConnectionController),
    discoveryService: asValue(discoveryService),
    discoveryController: asValue(discoveryController),
    torrentBlacklistRepository: asValue(torrentBlacklistRepository),
    torrentBlacklistService: asValue(torrentBlacklistService),
    torrentBlacklistController: asValue(torrentBlacklistController),
    llmTitleMatcher: asValue(llmTitleMatcher),
    fileOrganizer: asValue(fileOrganizer),
  })

  return container
}
