import type { FastifyRequest, FastifyReply } from 'fastify'
import type { SettingsService } from '@/services/settings-service'
import { getLogger, updateLogLevel } from '@/lib/logger'

const logger = getLogger('settings-controller')

const KEY_MAP = {
  // Frontend camelCase → DB snake_case
  appName: 'app_name',
  sessionSecret: 'session_secret',
  dataPath: 'data_path',
  tempPath: 'temp_path',
  logLevel: 'log_level',
  torrentGroupMinMembers: 'torrent_group_min_members',
  autoManageTorrents: 'auto_manage_torrents',
  cleanupDays: 'cleanup_days',
  metadataRename: 'metadata_rename',
  downloadPath: 'download_path',
  scenesPath: 'scenes_path',
  incompletePath: 'incomplete_path',
  downloadPaths: 'download_paths',
  subscriptionSearchCron: 'subscription_search_cron',
  torrentMonitorCron: 'torrent_monitor_cron',
  metadataRefreshCron: 'metadata_refresh_cron',
  cleanupCron: 'cleanup_cron',
  prowlarrSearchLimit: 'prowlarr_search_limit',
  llmEndpoint: 'llm_endpoint',
  matchingMethod: 'matching_method',
  llmProvider: 'llm_provider',
  llmApiKey: 'llm_api_key',
  textSimilarityThreshold: 'text_similarity_threshold',
  embeddingSimilarityThreshold: 'embedding_similarity_threshold',
  embeddingModel: 'embedding_model',
} as const

const KEY_CATEGORIES: Record<string, string> = {
  // DB key → category
  torrent_group_min_members: 'ai',
  auto_manage_torrents: 'torrent_management',
  cleanup_days: 'file_management',
  metadata_rename: 'file_management',
  download_path: 'download',
  scenes_path: 'download',
  incomplete_path: 'download',
  download_paths: 'download',
  subscription_search_cron: 'general',
  torrent_monitor_cron: 'general',
  metadata_refresh_cron: 'general',
  cleanup_cron: 'general',
  log_level: 'general',
  app_name: 'general',
  session_secret: 'general',
  data_path: 'general',
  temp_path: 'general',
  prowlarr_search_limit: 'ai',
  llm_endpoint: 'ai',
  matching_method: 'ai',
  llm_provider: 'ai',
  llm_api_key: 'ai',
  text_similarity_threshold: 'ai',
  embedding_similarity_threshold: 'ai',
  embedding_model: 'ai',
}

type SettingsItem = {
  key: string
  value: string
  category: string
  description?: string
}

function toDbKey(camelKey: string): string | undefined {
  return KEY_MAP[camelKey as keyof typeof KEY_MAP]
}

const REVERSE_MAP: Record<string, string> = {}
for (const [camel, snake] of Object.entries(KEY_MAP)) {
  REVERSE_MAP[snake] = camel
}

function toCamelKey(dbKey: string): string {
  return REVERSE_MAP[dbKey] ?? dbKey
}

function getCategory(dbKey: string): string {
  return KEY_CATEGORIES[dbKey] ?? 'general'
}

function isSettingsArray(body: unknown): body is SettingsItem[] {
  return Array.isArray(body) && body.length > 0 && typeof body[0] === 'object' && 'key' in body[0]
}

function isPlainObject(body: unknown): body is Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body) && 'key' in body === false
}

export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  async getAll(_request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const settings = await this.settingsService.getAll()
    const camelCased: Record<string, string> = {}
    for (const [key, value] of Object.entries(settings)) {
      camelCased[toCamelKey(key)] = value
    }
    return reply.send({ success: true, data: camelCased })
  }

  async getByCategory(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { category } = request.params as { category: string }
    const settings = await this.settingsService.getByCategory(category)
    const camelCased: Record<string, string> = {}
    for (const [key, value] of Object.entries(settings)) {
      camelCased[toCamelKey(key)] = value
    }
    return reply.send({ success: true, data: camelCased })
  }

  async update(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const body = request.body as unknown

    let items: SettingsItem[]

    if (isSettingsArray(body)) {
      // Direct API usage: [{ key, value, category }]
      items = body
    } else if (isPlainObject(body)) {
      // Frontend form submission: { camelKey: value }
      const converted: SettingsItem[] = []
      for (const [camelKey, value] of Object.entries(body)) {
        const dbKey = toDbKey(camelKey)
        if (dbKey && value !== undefined) {
          converted.push({
            key: dbKey,
            value: String(value),
            category: getCategory(dbKey),
          })
        } else {
          logger.warn({ camelKey }, 'Unknown settings key, skipping')
        }
      }
      items = converted
    } else {
      return reply.status(400).send({ success: false, error: 'Invalid settings format' })
    }

    await this.settingsService.setBulk(items)

    // If log_level changed, apply it immediately
    const logLevelItem = items.find((item) => item.key === 'log_level')
    if (logLevelItem) {
      updateLogLevel(logLevelItem.value)
      logger.info({ level: logLevelItem.value }, 'Log level updated at runtime')
    }

    return reply.send({ success: true })
  }
}
