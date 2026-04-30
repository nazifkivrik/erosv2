/**
 * Enriches scenes with metadata from TPDB and StashDB.
 * Triggered after a torrent is added to the client.
 */

import pino from 'pino'
import fs from 'node:fs'
import path from 'node:path'
import type { AdapterProvider } from '@/adapters/adapter-provider'
import type { SceneRepository } from '@/repositories/scene-repository'
import type { SettingsRepository } from '@/repositories/settings-repository'
import type { Scene } from '@repo/database'
import type { TPDBScene } from '@repo/shared-types'
import type { StashDBScene } from '@repo/shared-types'
import type { DbType } from '@repo/database'
import { performers, studios, scenePerformers, sceneStudios, scenes } from '@repo/database'
import { eq, and } from 'drizzle-orm'
import { computeSimilarity } from './similarity-service'
import { extractCoreTitle } from './torrent-title-parser'
import { DEFAULT_TEXT_THRESHOLD, DEFAULT_EMBEDDING_THRESHOLD } from './matching-constants'

export interface EnrichmentResult {
  success: boolean
  scene: Scene
  matchedProvider: 'tpdb' | 'stashdb' | 'none'
  matchedId: string | null
  error?: string
}

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 100)
}

export class MetadataEnrichmentService {
  private readonly logger = pino({ name: 'metadata-enrichment' })

  constructor(
    private readonly db: DbType,
    private readonly adapterProvider: AdapterProvider,
    private readonly sceneRepository: SceneRepository,
    private readonly settingsRepository: SettingsRepository,
  ) {}

  private cleanTitleForSearch(title: string): string {
    let cleaned = title

    // Remove file extensions
    cleaned = cleaned.replace(/\.(mkv|mp4|avi|mov|wmv|webm|m4v|flv|ogm)$/gi, '')

    // Remove bracketed content: [XC], [1080p], [AV1], [OnlyFans], etc.
    cleaned = cleaned.replace(/\[[^\]]*\]/g, '')

    // Remove parenthesized years: (2026), (2025)
    cleaned = cleaned.replace(/\(\d{4}\)/g, '')

    // Remove common release tags
    const tagsToRemove = [
      'XXX', 'HD', 'SD', 'FHD', 'UHD', '2160p', '1080p', '720p', '480p',
      'MP4', 'MKV', 'AV1', 'HEVC', 'H264', 'H\\.264', 'x264', 'x265',
      'AAC', 'SDXXX', 'P2P', 'NEW', 'rq',
    ]
    for (const tag of tagsToRemove) {
      cleaned = cleaned.replace(new RegExp(`\\b${tag}\\b`, 'gi'), '')
    }

    // Remove site release group patterns: MP4-WRB, MP4-P2P, P2P-XC, -WRB, -XXX, -XC
    cleaned = cleaned.replace(/[-_]?(MP4|P2P|SDXXX)[-_]/gi, '-')
    cleaned = cleaned.replace(/[-_]?(WRB|XC|XXX)[-_]/gi, '-')

    // Remove excess whitespace
    cleaned = cleaned.replace(/\s+/g, ' ').trim()

    return cleaned
  }

  async enrichScene(
    sceneId: number,
    title: string,
    options?: { performerId?: number; studioId?: number },
  ): Promise<EnrichmentResult> {
    const scene = await this.sceneRepository.findById(sceneId)
    if (!scene) {
      return {
        success: false,
        scene: null as unknown as Scene,
        matchedProvider: 'none',
        matchedId: null,
        error: 'Scene not found',
      }
    }

    // Resolve entity from scene + options to get external IDs
    const entityInfo = await this.resolveEntityFromScene(sceneId, options)

    // Step 1: Try performer-based matching if we have performer external IDs
    if (entityInfo?.performerExternalIds && (entityInfo.performerExternalIds.tpdb || entityInfo.performerExternalIds.stashdb)) {
      const performerMatch = await this.matchByPerformerScenes(
        title,
        entityInfo.performerExternalIds,
        entityInfo.performerExternalIds,
        entityInfo.performerNames ?? [],
      )

      if (performerMatch) {
        this.logger.info(
          { sceneId, provider: performerMatch.provider, score: performerMatch.score, matchedTitle: performerMatch.data.title },
          'Performer-based metadata match found',
        )

        if (performerMatch.provider === 'tpdb') {
          await this.applyTPDBMetadata(scene, performerMatch.data as TPDBScene)
        } else {
          await this.applyStashDBMetadata(scene, performerMatch.data as StashDBScene)
        }

        return {
          success: true,
          scene,
          matchedProvider: performerMatch.provider,
          matchedId: performerMatch.data.id,
        }
      }
    }

    // Step 2: Fall back to title search
    const tpdbResult = await this.searchByTitleTPDB(title)
    if (tpdbResult) {
      await this.applyTPDBMetadata(scene, tpdbResult)
      return {
        success: true,
        scene,
        matchedProvider: 'tpdb',
        matchedId: tpdbResult.id,
      }
    }

    const stashResult = await this.searchByTitleStashDB(title)
    if (stashResult) {
      await this.applyStashDBMetadata(scene, stashResult)
      return {
        success: true,
        scene,
        matchedProvider: 'stashdb',
        matchedId: stashResult.id,
      }
    }

    // No metadata provider matched — still create folder and mark as enriched
    const paths = await this.ensureFolderPath(scene)
    if (paths) {
      await this.sceneRepository.update(scene.id, {
        folderPath: paths.folderPath,
        nfoPath: paths.nfoPath,
        status: 'enriched',
      })
    }

    return {
      success: true,
      scene,
      matchedProvider: 'none',
      matchedId: null,
    }
  }

  private async resolveEntityFromScene(
    sceneId: number,
    options?: { performerId?: number; studioId?: number },
  ): Promise<{
    performerId?: number
    studioId?: number
    performerExternalIds?: { tpdb?: string; stashdb?: string }
    performerNames?: string[]
  } | null> {
    // Use explicitly provided performer/studio ID if given
    if (options?.performerId) {
      const [performer] = await this.db
        .select({ id: performers.id, name: performers.name, externalIds: performers.externalIds, aliases: performers.aliases })
        .from(performers)
        .where(eq(performers.id, options.performerId))
        .limit(1)

      if (performer) {
        const names = [performer.name, ...(performer.aliases ?? [])].filter(Boolean)
        return {
          performerId: performer.id,
          performerExternalIds: performer.externalIds ?? undefined,
          performerNames: names,
        }
      }
    }

    if (options?.studioId) {
      const [studio] = await this.db
        .select({ id: studios.id, externalIds: studios.externalIds })
        .from(studios)
        .where(eq(studios.id, options.studioId))
        .limit(1)

      if (studio) {
        return {
          studioId: studio.id,
        }
      }
    }

    // Fall back: look up from scene's relationships
    // Try scenePerformers first
    const scenePerformerRows = await this.db
      .select({ performerId: scenePerformers.performerId })
      .from(scenePerformers)
      .where(eq(scenePerformers.sceneId, sceneId))
      .limit(1)

    if (scenePerformerRows.length > 0) {
      const performerId = scenePerformerRows[0]!.performerId
      const [performer] = await this.db
        .select({ id: performers.id, name: performers.name, externalIds: performers.externalIds, aliases: performers.aliases })
        .from(performers)
        .where(eq(performers.id, performerId))
        .limit(1)

      if (performer) {
        const names = [performer.name, ...(performer.aliases ?? [])].filter(Boolean)
        return {
          performerId: performer.id,
          performerExternalIds: performer.externalIds ?? undefined,
          performerNames: names,
        }
      }
    }

    // Try sceneStudios
    const sceneStudioRows = await this.db
      .select({ studioId: sceneStudios.studioId })
      .from(sceneStudios)
      .where(eq(sceneStudios.sceneId, sceneId))
      .limit(1)

    if (sceneStudioRows.length > 0) {
      const studioId = sceneStudioRows[0]!.studioId
      const [studio] = await this.db
        .select({ id: studios.id, externalIds: studios.externalIds })
        .from(studios)
        .where(eq(studios.id, studioId))
        .limit(1)

      if (studio) {
        return {
          studioId: studio.id,
        }
      }
    }

    return null
  }

  private async matchByPerformerScenes(
    title: string,
    performerExternalIds: { tpdb?: string; stashdb?: string },
    _studioExternalIds: { tpdb?: string; stashdb?: string },
    performerNames: string[],
  ): Promise<{ provider: 'tpdb' | 'stashdb'; data: TPDBScene | StashDBScene; score: number } | null> {
    // Read matching method and threshold from settings
    const matchingMethodSetting = await this.settingsRepository.findByKey('matching_method')
    const matchingMethod = (matchingMethodSetting?.value as 'text' | 'embedding' | 'jaccard' | 'llm') ?? 'embedding'

    const isTextMethod = matchingMethod === 'jaccard' || matchingMethod === 'text'
    const thresholdSetting = isTextMethod
      ? await this.settingsRepository.findByKey('text_similarity_threshold')
      : await this.settingsRepository.findByKey('embedding_similarity_threshold')

    const threshold = thresholdSetting?.value
      ? parseFloat(thresholdSetting.value)
      : isTextMethod
        ? DEFAULT_TEXT_THRESHOLD
        : DEFAULT_EMBEDDING_THRESHOLD

    // Clean the torrent title for comparison
    const coreTorrentTitle = extractCoreTitle(title, performerNames)

    let bestMatch: { provider: 'tpdb' | 'stashdb'; data: TPDBScene | StashDBScene; score: number } | null = null
    let bestScore = 0

    // TPDB: try performer-based matching
    if (performerExternalIds.tpdb && this.adapterProvider.tpdbAdapter) {
      try {
        const tpdbScenes = await this.adapterProvider.tpdbAdapter.getPerformerScenesAll(performerExternalIds.tpdb)
        this.logger.info(
          { tpdbId: performerExternalIds.tpdb, sceneCount: tpdbScenes.length },
          'Fetched TPDB performer scenes for matching',
        )

        for (const scene of tpdbScenes) {
          try {
            const coreSceneTitle = extractCoreTitle(scene.title ?? '', performerNames)
            const score = await computeSimilarity(coreTorrentTitle, coreSceneTitle, {
              method: isTextMethod ? 'jaccard' : 'embedding',
              threshold,
              performerNames,
            })

            if (score > bestScore && score >= threshold) {
              bestScore = score
              bestMatch = { provider: 'tpdb', data: scene, score }
            }
          } catch {
            // Skip this scene if similarity computation fails
          }
        }
      } catch (error) {
        this.logger.warn(
          { error: error instanceof Error ? error.message : 'Unknown', tpdbId: performerExternalIds.tpdb },
          'Failed to fetch TPDB performer scenes, falling back to title search',
        )
      }
    }

    // StashDB: try performer-based matching
    if (performerExternalIds.stashdb && this.adapterProvider.stashdbAdapter) {
      try {
        const stashdbScenes = await this.adapterProvider.stashdbAdapter.getPerformerScenes(performerExternalIds.stashdb)
        this.logger.info(
          { stashdbId: performerExternalIds.stashdb, sceneCount: stashdbScenes.length },
          'Fetched StashDB performer scenes for matching',
        )

        for (const scene of stashdbScenes) {
          try {
            const coreSceneTitle = extractCoreTitle(scene.title ?? '', performerNames)
            const score = await computeSimilarity(coreTorrentTitle, coreSceneTitle, {
              method: isTextMethod ? 'jaccard' : 'embedding',
              threshold,
              performerNames,
            })

            if (score > bestScore && score >= threshold) {
              bestScore = score
              bestMatch = { provider: 'stashdb', data: scene, score }
            }
          } catch {
            // Skip this scene if similarity computation fails
          }
        }
      } catch (error) {
        this.logger.warn(
          { error: error instanceof Error ? error.message : 'Unknown', stashdbId: performerExternalIds.stashdb },
          'Failed to fetch StashDB performer scenes, falling back to title search',
        )
      }
    }

    return bestMatch
  }

  private async ensureFolderPath(scene: Scene): Promise<{ folderPath: string; nfoPath: string } | null> {
    const scenesPathSetting = await this.settingsRepository.findByKey('scenes_path')
    const scenesBasePath = scenesPathSetting?.value ?? '/media/scenes'
    const folderPath = path.join(scenesBasePath, scene.slug)
    const nfoPath = path.join(folderPath, 'movie.nfo')

    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true })
    }

    return { folderPath, nfoPath }
  }

  private async downloadPoster(coverUrl: string | null, folderPath: string): Promise<void> {
    if (!coverUrl) return
    try {
      const response = await fetch(coverUrl)
      if (response.ok) {
        const buffer = Buffer.from(await response.arrayBuffer())
        fs.writeFileSync(path.join(folderPath, 'folder.jpg'), buffer)
      }
    } catch {
      // Non-fatal: poster download failure shouldn't break enrichment
    }
  }

  private async searchByTitleTPDB(title: string): Promise<TPDBScene | null> {
    if (!this.adapterProvider.tpdbAdapter) return null

    try {
      const cleanedTitle = this.cleanTitleForSearch(title)
      const results = await this.adapterProvider.tpdbAdapter.searchScenes(cleanedTitle, 1)
      this.logger.info(
        { originalTitle: title, cleanedTitle, resultCount: results.length, provider: 'tpdb' },
        'Metadata search',
      )
      if (results.length > 0) {
        return results[0] ?? null
      }
    } catch {
      // Silently fail and try next provider
    }
    return null
  }

  private async searchByTitleStashDB(title: string): Promise<StashDBScene | null> {
    if (!this.adapterProvider.stashdbAdapter) return null

    try {
      const cleanedTitle = this.cleanTitleForSearch(title)
      const results = await this.adapterProvider.stashdbAdapter.searchScenes(cleanedTitle, 1)
      this.logger.info(
        { originalTitle: title, cleanedTitle, resultCount: results.length, provider: 'stashdb' },
        'Metadata search',
      )
      if (results.length > 0) {
        return results[0] ?? null
      }
    } catch {
      // Silently fail
    }
    return null
  }

  private async applyTPDBMetadata(scene: Scene, data: TPDBScene): Promise<void> {
    const updateData: Partial<Scene> = {
      title: data.title ?? scene.title,
      description: data.description ?? null,
      date: data.date ?? null,
      coverUrl: data.poster ?? data.image ?? null,
      images: data.poster ? [data.poster] : (data.image ? [data.image] : null),
      duration: data.duration ?? null,
      externalIds: {
        ...(scene.externalIds ?? {}),
        tpdb: data.id,
      },
      status: 'enriched',
    }

    await this.sceneRepository.update(scene.id, updateData)

    if (data.performers && data.performers.length > 0) {
      await this.linkPerformersFromTPDB(scene.id, data.performers)
    }

    if (data.site) {
      await this.linkStudioFromTPDB(scene.id, data.site)
    }

    // Ensure folder structure exists
    const paths = await this.ensureFolderPath(scene)
    if (paths) {
      // Download poster if coverUrl is available
      await this.downloadPoster(data.poster ?? data.image ?? null, paths.folderPath)

      // Update scene with paths
      await this.sceneRepository.update(scene.id, {
        folderPath: paths.folderPath,
        nfoPath: paths.nfoPath,
      })
    }
  }

  private async applyStashDBMetadata(scene: Scene, data: StashDBScene): Promise<void> {
    const images = data.images?.map((img) => img.url) ?? []

    const updateData: Partial<Scene> = {
      title: data.title ?? scene.title,
      description: data.details ?? null,
      date: data.date ?? null,
      coverUrl: images[0] ?? null,
      images: images.length > 1 ? images : null,
      duration: data.duration ?? null,
      externalIds: {
        ...(scene.externalIds ?? {}),
        stashdb: data.id,
      },
      status: 'enriched',
    }

    await this.sceneRepository.update(scene.id, updateData)

    if (data.performers && data.performers.length > 0) {
      await this.linkPerformersFromStashDB(scene.id, data.performers)
    }

    if (data.studio) {
      await this.linkStudioFromStashDB(scene.id, data.studio)
    }

    // Ensure folder structure exists
    const paths = await this.ensureFolderPath(scene)
    if (paths) {
      // Download poster if coverUrl is available
      await this.downloadPoster(images[0] ?? null, paths.folderPath)

      // Update scene with paths
      await this.sceneRepository.update(scene.id, {
        folderPath: paths.folderPath,
        nfoPath: paths.nfoPath,
      })
    }
  }

  private async linkPerformersFromTPDB(
    sceneId: number,
    tpdbPerformers: Array<{ id: string; name: string; image: string | null }>,
  ): Promise<void> {
    for (const tp of tpdbPerformers) {
      let existing = await this.db
        .select()
        .from(performers)
        .where(eq(performers.name, tp.name))
        .limit(1)

      let performerId: number

      if (existing.length === 0) {
        const created = await this.db.insert(performers).values({
          name: tp.name,
          slug: generateSlug(tp.name),
          imageUrl: tp.image ?? null,
          externalIds: { tpdb: tp.id },
        }).returning()
        if (!created[0]) return
        performerId = created[0].id
      } else {
        if (!existing[0]) return
        performerId = existing[0].id
      }

      const [existingLink] = await this.db
        .select()
        .from(scenePerformers)
        .where(and(eq(scenePerformers.sceneId, sceneId), eq(scenePerformers.performerId, performerId)))
        .limit(1)

      const alreadyLinked = !!existingLink
      if (!alreadyLinked) {
        await this.db.insert(scenePerformers).values({
          sceneId,
          performerId,
        })
      }
    }
  }

  private async linkStudioFromTPDB(
    sceneId: number,
    site: { id: string; name: string },
  ): Promise<void> {
    let existing = await this.db
      .select()
      .from(studios)
      .where(eq(studios.name, site.name))
      .limit(1)

    let studioId: number

    if (existing.length === 0) {
      const created = await this.db.insert(studios).values({
        name: site.name,
        slug: generateSlug(site.name),
        externalIds: { tpdb: site.id },
      }).returning()
      if (!created[0]) return
      studioId = created[0].id
    } else {
      if (!existing[0]) return
      studioId = existing[0].id
    }

    const [existingLink] = await this.db
      .select()
      .from(sceneStudios)
      .where(and(eq(sceneStudios.sceneId, sceneId), eq(sceneStudios.studioId, studioId)))
      .limit(1)

    const alreadyLinked = !!existingLink
    if (!alreadyLinked) {
      await this.db.insert(sceneStudios).values({
        sceneId,
        studioId,
      })
    }
  }

  private async linkPerformersFromStashDB(
    sceneId: number,
    stashPerformers: Array<{ performer: { id: string; name: string; image_path: string | null } }>,
  ): Promise<void> {
    for (const sp of stashPerformers) {
      const p = sp.performer
      let existing = await this.db
        .select()
        .from(performers)
        .where(eq(performers.name, p.name))
        .limit(1)

      let performerId: number

      if (existing.length === 0) {
        const created = await this.db.insert(performers).values({
          name: p.name,
          slug: generateSlug(p.name),
          imageUrl: p.image_path ?? null,
          externalIds: { stashdb: p.id },
        }).returning()
        if (!created[0]) return
        performerId = created[0].id
      } else {
        if (!existing[0]) return
        performerId = existing[0].id
      }

      const [existingLink] = await this.db
        .select()
        .from(scenePerformers)
        .where(and(eq(scenePerformers.sceneId, sceneId), eq(scenePerformers.performerId, performerId)))
        .limit(1)

      const alreadyLinked = !!existingLink
      if (!alreadyLinked) {
        await this.db.insert(scenePerformers).values({
          sceneId,
          performerId,
        })
      }
    }
  }

  private async linkStudioFromStashDB(
    sceneId: number,
    studio: { id: string; name: string; image_path: string | null },
  ): Promise<void> {
    let existing = await this.db
      .select()
      .from(studios)
      .where(eq(studios.name, studio.name))
      .limit(1)

    let studioId: number

    if (existing.length === 0) {
      const created = await this.db.insert(studios).values({
        name: studio.name,
        slug: generateSlug(studio.name),
        logoUrl: studio.image_path ?? null,
        externalIds: { stashdb: studio.id },
      }).returning()
      if (!created[0]) return
      studioId = created[0].id
    } else {
      if (!existing[0]) return
      studioId = existing[0].id
    }

    const [existingLink] = await this.db
      .select()
      .from(sceneStudios)
      .where(and(eq(sceneStudios.sceneId, sceneId), eq(sceneStudios.studioId, studioId)))
      .limit(1)

    const alreadyLinked = !!existingLink
    if (!alreadyLinked) {
      await this.db.insert(sceneStudios).values({
        sceneId,
        studioId,
      })
    }
  }
}
