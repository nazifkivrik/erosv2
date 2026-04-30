import type { DbType } from './connection'
import { settings, qualityProfiles } from './schema'
import type { QualityPreference } from './schema/quality-profiles'

const DEFAULT_SETTINGS = [
  { key: 'torrent_group_min_members', value: '2', category: 'ai', description: 'Minimum torrent group members to create a scene' },
  { key: 'auto_manage_torrents', value: 'true', category: 'torrent_management', description: 'Auto pause/retry stalled torrents' },
  { key: 'cleanup_days', value: '7', category: 'file_management', description: 'Days before cleaning up completed torrents' },
  { key: 'metadata_rename', value: 'true', category: 'file_management', description: 'Rename files with metadata' },
  { key: 'download_path', value: '/downloads', category: 'download', description: 'Default download path (shared with torrent client)' },
  { key: 'scenes_path', value: '/media/scenes', category: 'download', description: 'Organized scenes path' },
  { key: 'download_paths', value: JSON.stringify([
    { id: 1, name: 'Downloads', path: '/downloads', type: 'download', isActive: true },
    { id: 2, name: 'Scenes', path: '/media/scenes', type: 'scenes', isActive: true },
  ]), category: 'download', description: 'Configured download and media paths' },
  { key: 'subscription_search_cron', value: '0 */6 * * *', category: 'general', description: 'Subscription search schedule' },
  { key: 'torrent_monitor_cron', value: '*/5 * * * *', category: 'general', description: 'Torrent monitor schedule' },
  { key: 'metadata_refresh_cron', value: '0 3 * * *', category: 'general', description: 'Metadata refresh schedule' },
  { key: 'cleanup_cron', value: '0 0 * * 0', category: 'general', description: 'Cleanup schedule' },
  { key: 'log_level', value: 'info', category: 'general', description: 'Job log detail level: info (summary) or debug (full detail including cleaned titles, filtered results)' },
  { key: 'prowlarr_search_limit', value: '0', category: 'ai', description: 'Maximum results to fetch from Prowlarr per search (0 = unlimited)' },
  { key: 'llm_endpoint', value: '', category: 'ai', description: 'LLM API endpoint URL' },
  { key: 'matching_method', value: 'embedding', category: 'ai', description: 'Matching method: text (Jaccard), embedding (cross-encoder), or llm (LLM selection)' },
  { key: 'text_similarity_threshold', value: '0.40', category: 'ai', description: 'Jaccard text similarity threshold for grouping' },
  { key: 'embedding_similarity_threshold', value: '0.55', category: 'ai', description: 'Embedding cosine similarity threshold for grouping' },
  { key: 'embedding_model', value: 'Xenova/all-MiniLM-L6-v2', category: 'ai', description: 'Embedding model for similarity computation' },
  { key: 'llm_provider', value: 'ollama', category: 'ai', description: 'LLM API provider: ollama, openai, or gemini' },
  { key: 'llm_api_key', value: '', category: 'ai', description: 'API key for external LLM providers (OpenAI, Gemini)' },
] as const

/**
 * Populates the database with default settings if none exist.
 * Also adds any missing settings for existing databases (migration).
 * Idempotent - safe to run multiple times.
 */
export async function seedDatabase(db: DbType): Promise<void> {
  const existing = await db.select().from(settings)
  const existingKeys = new Set(existing.map(s => s.key))

  if (existing.length === 0) {
    // Fresh database: insert all defaults
    await db.insert(settings).values(DEFAULT_SETTINGS as any)
    return
  }

  // Existing database: insert only missing settings (migration)
  const missingSettings = DEFAULT_SETTINGS.filter(s => !existingKeys.has(s.key))
  if (missingSettings.length > 0) {
    await db.insert(settings).values(missingSettings as any)
  }
}

// userId: 1 is a seed-time default for this single-user local app.
// The schema has userId as NOT NULL with no default, so this value
// is set here. In a multi-user system, this would be fetched from the session.
const DEFAULT_QUALITY_PROFILES = [
  {
    name: '4K Ultra',
    userId: 1,
    isDefault: false,
    preferences: [
      { quality: '2160p', source: 'bluray', minSeeders: 3, maxSizeGB: 60, priority: 1 },
      { quality: '2160p', source: 'webdl', minSeeders: 3, maxSizeGB: 50, priority: 2 },
      { quality: '2160p', source: 'webrip', minSeeders: 2, maxSizeGB: 50, priority: 3 },
      { quality: '1080p', source: 'bluray', minSeeders: 2, maxSizeGB: 30, priority: 4 },
      { quality: '1080p', source: 'webdl', minSeeders: 2, maxSizeGB: 25, priority: 5 },
    ] as QualityPreference[],
  },
  {
    name: 'HD 1080p',
    userId: 1,
    isDefault: true,
    preferences: [
      { quality: '1080p', source: 'bluray', minSeeders: 2, maxSizeGB: 25, priority: 1 },
      { quality: '1080p', source: 'webdl', minSeeders: 2, maxSizeGB: 20, priority: 2 },
      { quality: '1080p', source: 'webrip', minSeeders: 1, maxSizeGB: 20, priority: 3 },
      { quality: '720p', source: 'bluray', minSeeders: 1, maxSizeGB: 15, priority: 4 },
      { quality: '720p', source: 'webdl', minSeeders: 1, maxSizeGB: 15, priority: 5 },
    ] as QualityPreference[],
  },
  {
    name: 'SD Compact',
    userId: 1,
    isDefault: false,
    preferences: [
      { quality: '720p', source: 'webdl', minSeeders: 1, maxSizeGB: 10, priority: 1 },
      { quality: '720p', source: 'webrip', minSeeders: 1, maxSizeGB: 10, priority: 2 },
      { quality: '480p', source: 'any', minSeeders: 1, maxSizeGB: 5, priority: 3 },
      { quality: 'any', source: 'any', minSeeders: 1, maxSizeGB: 5, priority: 4 },
    ] as QualityPreference[],
  },
  {
    name: 'Any Quality',
    userId: 1,
    isDefault: false,
    preferences: [{ quality: 'any', source: 'any', minSeeders: 1, maxSizeGB: 50, priority: 1 }] as QualityPreference[],
  },
] as const

/**
 * Populates the database with predefined quality profiles if none exist.
 * Idempotent - safe to run multiple times.
 */
export async function seedQualityProfiles(db: DbType): Promise<void> {
  const existing = await db.select().from(qualityProfiles).limit(1)
  if (existing.length > 0) {
    return
  }

  await db.insert(qualityProfiles).values(DEFAULT_QUALITY_PROFILES as any)
}