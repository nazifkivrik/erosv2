/**
 * Orchestrates the end-to-end subscription search flow:
 * - Search Prowlarr for torrents
 * - Group results
 * - Filter by quality profile
 * - Add to client
 * - Enrich metadata
 * Called by background job every 6 hours.
 */

import { getLogger, updateLogLevel } from '@/lib/logger'

const logger = getLogger('subscription-search')

const SPAM_INDEXERS = new Set(['Sexy-Pics'])

const SPAM_TITLE_PATTERNS = [
  /watch\s+and\s+download/i,
  /luluvdo\.com/i,
  /lulustream/i,
  /please\s+click/i,
  /join.*telegram/i,
  /WATCH\s+FULL\s+VIDEO/i,
  /https?:\/\/\S+\.\w{2,4}$/i, // URL at end of title
  /https?:\/\/[^\s]+/i, // URL anywhere in title
] as const

import type { AdapterProvider } from '@/adapters/adapter-provider'
import type { SubscriptionRepository } from '@/repositories/subscription-repository'
import type { DownloadQueueRepository } from '@/repositories/download-queue-repository'
import type { SceneRepository } from '@/repositories/scene-repository'
import type { SettingsRepository } from '@/repositories/settings-repository'
import type { TorrentBlacklistService } from '@/services/torrent-blacklist-service'
import type { LlmTitleMatcher } from '@/services/llm-title-matcher'
import type { DbType } from '@repo/database'
import type { Subscription, QualityPreference } from '@repo/database'
import type { TorrentGroup, TorrentGroupMember } from './torrent-grouping-service'
import { groupTorrents } from './torrent-grouping-service'
import { selectBestFromFiltered as selectBest } from './quality-filter-service'
import { parseTorrentTitle, extractCoreTitle } from './torrent-title-parser'
import type { MetadataEnrichmentService } from './metadata-enrichment-service'
import { NfoGenerator } from './nfo-generator'
import { ProwlarrSearchResult } from '@repo/shared-types'
import { performers, studios, scenePerformers, sceneStudios, scenes, qualityProfiles, torrentGroups } from '@repo/database'
import { eq, and } from 'drizzle-orm'

export interface SubscriptionSearchProgress {
  subscriptionId: number
  groupsFound: number
  groupsAdded: number
}

export type ProgressCallback = (processed: number, total: number) => Promise<void>

export interface SubscriptionSearchResult {
  subscriptionId: number
  groupsFound: number
  groupsAdded: number
  errors: string[]
  matchingMethod?: string
  debug?: {
    searchQuery: string
    prowlarrRawCount: number
    prowlarrByIndexer: Record<string, number>
    relevanceFilter: { before: number; after: number; names: string[] }
    groups: Array<{
      normalizedTitle: string
      memberCount: number
      bestSeeders: number
      bestSize: number
      sourceIndexers: string[]
      members: Array<{
        title: string
        indexer: string
        seeders: number
        size: number
        hasMagnet: boolean
        coreTitle: string
        parsedDate: string | null
      }>
    }>
    // Debug-only fields (only populated when log_level=debug)
    cleanedTitles?: Array<{
      raw: string
      core: string
      date: string | null
      indexer: string
    }>
    filteredOut?: Array<{
      title: string
      indexer: string
      reason: string
    }>
    // LLM debug fields
    llmDebug?: {
      candidateCount: number
      selectedIndex: number
      confidence: number
      reason: string
      model: string
      provider: string
      prompt?: string
      rawResponse?: string
      fellBackToFirst: boolean
    }
    processGroupSteps?: Array<{
      step: string
      success: boolean
      detail?: string
    }>
  }
}

export class SubscriptionSearchOrchestrator {
  private readonly enrichmentService: MetadataEnrichmentService
  private readonly nfoGenerator: NfoGenerator
  private readonly llmTitleMatcher: LlmTitleMatcher

  constructor(
    private readonly db: DbType,
    private readonly adapterProvider: AdapterProvider,
    private readonly subscriptionRepo: SubscriptionRepository,
    private readonly downloadQueueRepo: DownloadQueueRepository,
    private readonly sceneRepo: SceneRepository,
    private readonly settingsRepo: SettingsRepository,
    private readonly torrentBlacklistService: TorrentBlacklistService,
    metadataEnrichmentService: MetadataEnrichmentService,
    llmTitleMatcher: LlmTitleMatcher,
  ) {
    this.enrichmentService = metadataEnrichmentService
    this.nfoGenerator = new NfoGenerator()
    this.llmTitleMatcher = llmTitleMatcher
  }

  async searchAll(progressCallback?: ProgressCallback): Promise<SubscriptionSearchResult[]> {
    const activeSubscriptions = await this.subscriptionRepo.findActive()

    // Read matching method for summary logging
    const matchingMethodSetting = await this.settingsRepo.findByKey('matching_method')
    const matchingMethod = matchingMethodSetting?.value ?? 'embedding'

    logger.info({
      count: activeSubscriptions.length,
      matchingMethod,
    }, 'Starting subscription search')

    const results: SubscriptionSearchResult[] = []

    // Set initial itemsTotal if progress callback provided
    if (progressCallback) {
      await progressCallback(0, activeSubscriptions.length)
    }

    let processedCount = 0
    for (const subscription of activeSubscriptions) {
      try {
        const result = await this.search(subscription)
        const logMethod = result.matchingMethod === 'llm' ? 'LLM selection' : 'Grouping'
        logger.info(
          { subscriptionId: result.subscriptionId, groupsFound: result.groupsFound, groupsAdded: result.groupsAdded, matchingMethod: result.matchingMethod, errors: result.errors },
          `Subscription search complete (${logMethod})`
        )
        results.push(result)
        processedCount++
        if (progressCallback) {
          await progressCallback(processedCount, activeSubscriptions.length)
        }
      } catch (error) {
        processedCount++
        if (progressCallback) {
          await progressCallback(processedCount, activeSubscriptions.length)
        }
        results.push({
          subscriptionId: subscription.id,
          groupsFound: 0,
          groupsAdded: 0,
          errors: [error instanceof Error ? error.message : 'Unknown error'],
        })
      }
    }

    return results
  }

  async search(subscription: Subscription): Promise<SubscriptionSearchResult> {
    const result: SubscriptionSearchResult = {
      subscriptionId: subscription.id,
      groupsFound: 0,
      groupsAdded: 0,
      errors: [],
    }

    if (!this.adapterProvider.prowlarrAdapter) {
      result.errors.push('Indexer (Prowlarr) not configured')
      return result
    }

    const searchQuery = await this.buildSearchQuery(subscription)
    logger.info({ subscriptionId: subscription.id, query: searchQuery }, 'Built search query')

    const logLevelSetting = await this.settingsRepo.findByKey('log_level')
    const isDebug = logLevelSetting?.value === 'debug'

    // Sync Pino logger level with the log_level setting
    updateLogLevel(logLevelSetting?.value ?? 'info')

    if (isDebug) {
      const subType = subscription.performerId ? 'performer' : subscription.studioId ? 'studio' : 'unknown'
      logger.debug({ subscriptionId: subscription.id, type: subType, performerId: subscription.performerId, studioId: subscription.studioId, qualityProfileId: subscription.qualityProfileId }, 'Subscription details')
    }

    // Only create debug object and build expensive debug data when log_level is 'debug'
    let debug: SubscriptionSearchResult['debug'] | undefined
    if (isDebug) {
      debug = {
        searchQuery: searchQuery ?? '',
        prowlarrRawCount: 0,
        prowlarrByIndexer: {},
        relevanceFilter: { before: 0, after: 0, names: [] },
        groups: [],
        cleanedTitles: [],
        filteredOut: [],
        llmDebug: undefined,
        processGroupSteps: [],
      }
      result.debug = debug
    }

    if (!searchQuery) {
      result.errors.push('Could not build search query for subscription')
      return result
    }

    let searchResults: ProwlarrSearchResult[]
    try {
      const searchLimit = await this.getProwlarrSearchLimit()
      searchResults = await this.adapterProvider.prowlarrAdapter.search(searchQuery, { limit: searchLimit })
      logger.info({ subscriptionId: subscription.id, resultCount: searchResults.length }, 'Prowlarr search complete')

      if (isDebug) {
        debug!.prowlarrRawCount = searchResults.length
        debug!.prowlarrByIndexer = searchResults.reduce((acc, r) => {
          acc[r.indexer] = (acc[r.indexer] ?? 0) + 1
          return acc
        }, {} as Record<string, number>)
      }

      if (isDebug) {
        logger.info({
          subscriptionId: subscription.id,
          resultCount: searchResults.length,
          byIndexer: debug!.prowlarrByIndexer,
          results: searchResults.slice(0, 20).map(r => ({
            title: r.title,
            indexer: r.indexer,
            seeders: r.seeders,
            size: `${(r.size / (1024*1024*1024)).toFixed(2)} GB`,
            hasMagnet: !!r.magnetUrl,
            hasDownload: !!r.downloadUrl,
          }))
        }, 'Raw Prowlarr results received')
      }
    } catch (error) {
      result.errors.push(`Prowlarr search failed: ${error instanceof Error ? error.message : 'Unknown'}`)
      return result
    }

    if (searchResults.length === 0) {
      const matchingMethodSetting = await this.settingsRepo.findByKey('matching_method')
      result.matchingMethod = (matchingMethodSetting?.value as 'text' | 'embedding' | 'jaccard' | 'llm') || 'embedding'
      return result
    }

    // Filter spam indexers and spam title patterns
    const spamFiltered = this.filterSpamResults(searchResults)
    if (spamFiltered.removed.length > 0) {
      logger.info({
        subscriptionId: subscription.id,
        removed: spamFiltered.removed.length,
        details: spamFiltered.removed.map(r => ({ indexer: r.indexer, reason: r.reason }))
      }, 'Spam results filtered')
    }

    if (isDebug && spamFiltered.removed.length > 0) {
      logger.debug({
        subscriptionId: subscription.id,
        spamRemoved: spamFiltered.removed.map(r => ({ title: r.title, indexer: r.indexer, reason: r.reason }))
      }, 'Spam results removed (debug)')
    }

    // Only accumulate filteredOut when in debug mode
    if (isDebug && spamFiltered.removed.length > 0) {
      debug!.filteredOut = [
        ...(debug!.filteredOut ?? []),
        ...spamFiltered.removed,
      ]
    }

    searchResults = spamFiltered.clean

    // Filter out results with zero seeders
    const zeroSeeded = this.filterZeroSeeders(searchResults)
    if (zeroSeeded.removed.length > 0) {
      logger.info({
        subscriptionId: subscription.id,
        removed: zeroSeeded.removed.length,
        details: zeroSeeded.removed.map(r => ({ indexer: r.indexer, reason: r.reason }))
      }, 'Zero seeder results filtered')
    }

    if (isDebug && zeroSeeded.removed.length > 0) {
      logger.debug({
        subscriptionId: subscription.id,
        zeroSeededRemoved: zeroSeeded.removed.map(r => ({ title: r.title, indexer: r.indexer, reason: r.reason }))
      }, 'Zero seeder results removed (debug)')
    }

    // Only accumulate filteredOut when in debug mode
    if (isDebug && zeroSeeded.removed.length > 0) {
      debug!.filteredOut = [
        ...(debug!.filteredOut ?? []),
        ...zeroSeeded.removed,
      ]
    }

    searchResults = zeroSeeded.clean

    // Filter results by performer/studio relevance
    const relevanceNames = await this.getRelevanceNames(subscription)
    const beforeFilter = searchResults.length

    // Capture filtered-out results in debug mode before filtering
    const preFilterResults = isDebug ? [...searchResults] : []

    searchResults = this.filterByRelevance(searchResults, relevanceNames)
    logger.info({
      subscriptionId: subscription.id,
      beforeFilter,
      afterFilter: searchResults.length,
      filtered: beforeFilter - searchResults.length,
      relevanceNames,
    }, 'Relevance filter applied')

    // Collect cleaned titles and filtered-out results in debug mode (expensive operations)
    if (isDebug) {
      debug!.cleanedTitles = searchResults.map(r => {
        const parsed = parseTorrentTitle(r.title)
        const core = extractCoreTitle(r.title, relevanceNames.length > 0 ? relevanceNames : [])
        return {
          raw: r.title,
          core: core,
          date: parsed.date,
          indexer: r.indexer,
        }
      })

      if (preFilterResults.length > searchResults.length) {
        const filteredSet = new Set(searchResults.map(r => r.title))
        debug!.filteredOut = preFilterResults
          .filter(r => !filteredSet.has(r.title))
          .map(r => ({
            title: r.title,
            indexer: r.indexer,
            reason: `No relevance name match (${relevanceNames.join(', ')})`,
          }))
      }

      debug!.relevanceFilter = { before: beforeFilter, after: searchResults.length, names: relevanceNames }

      logger.debug({
        subscriptionId: subscription.id,
        cleanedTitles: debug!.cleanedTitles,
        filteredOut: debug!.filteredOut,
      }, 'Title cleaning and relevance filter details (debug)')
    }

    if (searchResults.length === 0) {
      const matchingMethodSetting = await this.settingsRepo.findByKey('matching_method')
      result.matchingMethod = (matchingMethodSetting?.value as 'text' | 'embedding' | 'jaccard' | 'llm') || 'embedding'
      return result
    }

    // Read matching_method setting
    const matchingMethodSetting = await this.settingsRepo.findByKey('matching_method')
    const matchingMethod = (matchingMethodSetting?.value as 'text' | 'embedding' | 'jaccard' | 'llm') || 'embedding'
    result.matchingMethod = matchingMethod

    logger.info({
      subscriptionId: subscription.id,
      matchingMethod,
      rawValue: matchingMethodSetting?.value ?? '(not found in DB)',
    }, 'Using matching method')

    const qualityProfilePreferences = await this.getQualityProfilePreferences(subscription)

    // LLM mode: skip grouping, use LLM to pick one torrent directly
    if (matchingMethod === 'llm') {
      const candidates = searchResults.map(r => {
        const parsed = parseTorrentTitle(r.title)
        return {
          title: r.title,
          seeders: r.seeders || 0,
          size: formatSize(r.size),
          quality: parsed.quality || 'unknown',
          source: parsed.source || 'unknown',
          indexer: r.indexer || 'unknown',
        }
      })

      logger.info({ subscriptionId: subscription.id, candidateCount: candidates.length, hasQualityProfile: !!qualityProfilePreferences }, 'LLM mode: evaluating candidates')

      const llmResult = await this.llmTitleMatcher.selectBest(
        candidates,
        qualityProfilePreferences?.preferences ?? []
      )

      if (llmResult && llmResult.selectedIndex >= 0 && llmResult.selectedIndex < searchResults.length) {
        const selectedResult = searchResults[llmResult.selectedIndex]!
        const parsed = parseTorrentTitle(selectedResult.title)

        logger.info({
          subscriptionId: subscription.id,
          selectedIndex: llmResult.selectedIndex,
          selectedTitle: selectedResult.title.substring(0, 60),
          candidateCount: searchResults.length,
          confidence: llmResult.confidence,
          reason: llmResult.reason,
        }, 'LLM selected torrent from candidates')

        // Create a synthetic group with the single selected torrent
        const syntheticGroup: TorrentGroup = {
          normalizedTitle: parsed.normalizedTitle || selectedResult.title.substring(0, 50),
          originalTitle: selectedResult.title,
          members: [{
            title: selectedResult.title,
            infoHash: selectedResult.infoHash,
            magnetUri: selectedResult.magnetUrl ?? null,
            size: selectedResult.size,
            seeders: selectedResult.seeders,
            leechers: selectedResult.leechers,
            indexer: selectedResult.indexer,
            publishDate: selectedResult.publishDate ?? null,
            downloadUrl: selectedResult.downloadUrl ?? null,
            parsed,
            guid: selectedResult.guid,
            indexerId: selectedResult.indexerId,
            coreTitle: extractCoreTitle(selectedResult.title, relevanceNames),
            sceneCode: parsed.sceneCode,
          }],
          memberCount: 1,
          sourceIndexers: [selectedResult.indexer],
          bestTorrent: null, // Will be set by processGroup
        }
        syntheticGroup.bestTorrent = syntheticGroup.members[0] ?? null

        if (isDebug) {
          debug!.groups = [{
            normalizedTitle: parsed.normalizedTitle || selectedResult.title.substring(0, 50),
            memberCount: 1,
            bestSeeders: selectedResult.seeders,
            bestSize: selectedResult.size,
            sourceIndexers: [selectedResult.indexer],
            members: [{
              title: selectedResult.title,
              indexer: selectedResult.indexer,
              seeders: selectedResult.seeders,
              size: selectedResult.size,
              hasMagnet: !!(selectedResult.magnetUrl || selectedResult.infoHash),
              coreTitle: extractCoreTitle(selectedResult.title, relevanceNames),
              parsedDate: selectedResult.publishDate ?? null,
            }],
          }]
          debug!.llmDebug = {
            candidateCount: candidates.length,
            selectedIndex: llmResult.selectedIndex,
            confidence: llmResult.confidence,
            reason: llmResult.reason,
            model: 'unknown', // model info is internal to LlmTitleMatcher
            provider: 'unknown', // provider info is internal to LlmTitleMatcher
            fellBackToFirst: false,
          }
        }

        result.groupsFound = 1

        try {
          const added = await this.processGroup(syntheticGroup, subscription, qualityProfilePreferences, isDebug, debug?.processGroupSteps)
          if (added) {
            result.groupsAdded++
          }
        } catch (error) {
          result.errors.push(`LLM selection: ${error instanceof Error ? error.message : 'Unknown'}`)
        }
      } else {
        // LLM failed or returned invalid index, fall back to first result
        logger.warn({ subscriptionId: subscription.id, llmResult, candidateCount: searchResults.length }, 'LLM returned invalid result, falling back to first candidate')

        if (searchResults.length > 0) {
          const firstResult = searchResults[0]!
          const parsed = parseTorrentTitle(firstResult.title)

          const syntheticGroup: TorrentGroup = {
            normalizedTitle: parsed.normalizedTitle || firstResult.title.substring(0, 50),
            originalTitle: firstResult.title,
            members: [{
              title: firstResult.title,
              infoHash: firstResult.infoHash,
              magnetUri: firstResult.magnetUrl ?? null,
              size: firstResult.size,
              seeders: firstResult.seeders,
              leechers: firstResult.leechers,
              indexer: firstResult.indexer,
              publishDate: firstResult.publishDate ?? null,
              downloadUrl: firstResult.downloadUrl ?? null,
              parsed,
              guid: firstResult.guid,
              indexerId: firstResult.indexerId,
              coreTitle: extractCoreTitle(firstResult.title, relevanceNames),
              sceneCode: parsed.sceneCode,
            }],
            memberCount: 1,
            sourceIndexers: [firstResult.indexer],
            bestTorrent: null,
          }
          syntheticGroup.bestTorrent = syntheticGroup.members[0] ?? null

          if (isDebug) {
            debug!.groups = [{
              normalizedTitle: parsed.normalizedTitle || firstResult.title.substring(0, 50),
              memberCount: 1,
              bestSeeders: firstResult.seeders,
              bestSize: firstResult.size,
              sourceIndexers: [firstResult.indexer],
              members: [{
                title: firstResult.title,
                indexer: firstResult.indexer,
                seeders: firstResult.seeders,
                size: firstResult.size,
                hasMagnet: !!(firstResult.magnetUrl || firstResult.infoHash),
                coreTitle: extractCoreTitle(firstResult.title, relevanceNames),
                parsedDate: firstResult.publishDate ?? null,
              }],
            }]
            debug!.llmDebug = {
              candidateCount: searchResults.length,
              selectedIndex: 0,
              confidence: 0,
              reason: llmResult?.reason ?? 'LLM returned invalid result',
              model: 'unknown',
              provider: 'unknown',
              fellBackToFirst: true,
            }
          }

          result.groupsFound = 1

          try {
            const added = await this.processGroup(syntheticGroup, subscription, qualityProfilePreferences, isDebug, debug?.processGroupSteps)
            if (added) {
              result.groupsAdded++
            }
          } catch (error) {
            result.errors.push(`Fallback selection: ${error instanceof Error ? error.message : 'Unknown'}`)
          }
        }
      }

      await this.subscriptionRepo.update(subscription.id, {
        lastSearchedAt: new Date(),
      })

      return result
    }

    // Text or Embedding mode: use grouping as before
    const minMemberCount = await this.getMinMemberCount()
    const groupMatchingMethod = (matchingMethod === 'jaccard' || matchingMethod === 'text') ? 'jaccard' : 'embedding'

    const groups = await groupTorrents(searchResults, {
      minMemberCount,
      performerNames: relevanceNames,
      settingsRepo: this.settingsRepo,
      matchingMethod: groupMatchingMethod,
    })

    logger.info(
      {
        subscriptionId: subscription.id,
        matchingMethod,
        groupsFound: groups.length,
        groups: groups.map(g => ({
          title: g.normalizedTitle,
          memberCount: g.memberCount,
          bestSeeders: g.bestTorrent?.seeders ?? 0,
          bestSize: g.bestTorrent?.size ?? 0,
          indexers: g.sourceIndexers
        }))
      },
      'Torrent groups formed'
    )

    if (isDebug) {
      logger.debug({
        subscriptionId: subscription.id,
        groups: debug!.groups,
      }, 'Torrent group details (debug)')
    }

    // Only populate groups with full member details in debug mode (expensive)
    if (isDebug) {
      debug!.groups = groups.map(g => ({
        normalizedTitle: g.normalizedTitle,
        memberCount: g.memberCount,
        bestSeeders: g.bestTorrent?.seeders ?? 0,
        bestSize: g.bestTorrent?.size ?? 0,
        sourceIndexers: g.sourceIndexers ?? [],
        members: g.members.map(m => ({
          title: m.title,
          indexer: m.indexer ?? '',
          seeders: m.seeders ?? 0,
          size: m.size ?? 0,
          hasMagnet: !!(m.magnetUri || m.infoHash),
          coreTitle: m.coreTitle ?? '',
          parsedDate: m.publishDate ?? null,
        }))
      }))
    }

    result.groupsFound = groups.length

    for (const group of groups) {
      try {
        const added = await this.processGroup(group, subscription, qualityProfilePreferences, isDebug, debug?.processGroupSteps)
        if (added) {
          result.groupsAdded++
        }
      } catch (error) {
        result.errors.push(`Group ${group.normalizedTitle}: ${error instanceof Error ? error.message : 'Unknown'}`)
      }
    }

    await this.subscriptionRepo.update(subscription.id, {
      lastSearchedAt: new Date(),
    })

    return result
  }

  private async buildSearchQuery(subscription: Subscription): Promise<string | null> {
    if (subscription.performerId) {
      const [performer] = await this.db
        .select()
        .from(performers)
        .where(eq(performers.id, subscription.performerId))
        .limit(1)

      return performer?.name ?? null
    }

    if (subscription.studioId) {
      const [studio] = await this.db
        .select()
        .from(studios)
        .where(eq(studios.id, subscription.studioId))
        .limit(1)

      return studio?.name ?? null
    }

    return null
  }

  private async getRelevanceNames(subscription: Subscription): Promise<string[]> {
    const names: string[] = []

    if (subscription.performerId) {
      const [performer] = await this.db
        .select({ name: performers.name, aliases: performers.aliases })
        .from(performers)
        .where(eq(performers.id, subscription.performerId))
        .limit(1)

      if (performer) {
        names.push(performer.name)
        if (performer.aliases && Array.isArray(performer.aliases)) {
          names.push(...performer.aliases)
        }
      }
    }

    if (subscription.studioId) {
      const [studio] = await this.db
        .select({ name: studios.name })
        .from(studios)
        .where(eq(studios.id, subscription.studioId))
        .limit(1)

      if (studio) {
        names.push(studio.name)
      }
    }

    return names
  }

  private filterByRelevance(results: ProwlarrSearchResult[], names: string[]): ProwlarrSearchResult[] {
    if (names.length === 0) return results

    return results.filter((result) => {
      const titleLower = result.title.toLowerCase()
      return names.some((name) => {
        return titleLower.includes(name.toLowerCase())
      })
    })
  }

  private filterSpamResults(
    results: ProwlarrSearchResult[],
  ): { clean: ProwlarrSearchResult[]; removed: Array<{ title: string; indexer: string; reason: string }> } {
    const removed: Array<{ title: string; indexer: string; reason: string }> = []
    const clean = results.filter((result) => {
      // Filter out spam indexers entirely
      if (SPAM_INDEXERS.has(result.indexer)) {
        removed.push({ title: result.title, indexer: result.indexer, reason: 'spam_indexer' })
        return false
      }

      // Filter out results with spam title patterns
      for (const pattern of SPAM_TITLE_PATTERNS) {
        if (pattern.test(result.title)) {
          removed.push({ title: result.title, indexer: result.indexer, reason: `title_match:${pattern.source}` })
          return false
        }
      }

      return true
    })

    return { clean, removed }
  }

  private filterZeroSeeders(
    results: ProwlarrSearchResult[],
  ): { clean: ProwlarrSearchResult[]; removed: Array<{ title: string; indexer: string; reason: string }> } {
    const removed: Array<{ title: string; indexer: string; reason: string }> = []
    const clean = results.filter((result) => {
      if ((result.seeders ?? 0) <= 0) {
        removed.push({ title: result.title, indexer: result.indexer, reason: 'zero_seeders' })
        return false
      }
      return true
    })

    return { clean, removed }
  }

  private async getMinMemberCount(): Promise<number> {
    const settings = await this.settingsRepo.findByKey('torrent_group_min_members')
    if (settings) {
      const value = parseInt(settings.value, 10)
      if (!isNaN(value) && value >= 2) {
        return value
      }
    }
    return 2
  }

  private async getProwlarrSearchLimit(): Promise<number> {
    const settings = await this.settingsRepo.findByKey('prowlarr_search_limit')
    if (settings) {
      const value = parseInt(settings.value, 10)
      if (!isNaN(value)) {
        if (value === 0) return 0 // 0 means unlimited — adapter skips the param
        if (value > 0) return Math.min(value, 500) // Cap at 500 to prevent abuse
      }
    }
    return 100 // default
  }

  private async getQualityProfilePreferences(subscription: Subscription): Promise<{ preferences: QualityPreference[] } | null> {
    if (!subscription.qualityProfileId) return null

    const [profile] = await this.db
      .select()
      .from(qualityProfiles)
      .where(eq(qualityProfiles.id, subscription.qualityProfileId))
      .limit(1)

    if (profile?.preferences && Array.isArray(profile.preferences)) {
      return { preferences: profile.preferences }
    }
    return null
  }

  private async processGroup(
    group: TorrentGroup,
    subscription: Subscription,
    qualityProfile: { preferences: QualityPreference[] } | null,
    isDebug: boolean,
    processGroupSteps?: Array<{ step: string; success: boolean; detail?: string }>,
  ): Promise<boolean> {
    logger.info({ group: group.normalizedTitle, memberCount: group.memberCount }, 'Processing group')
    let bestMember: TorrentGroupMember | null = null

    if (qualityProfile?.preferences?.[0]) {
      bestMember = selectBest(group, qualityProfile.preferences[0])
    }

    if (!bestMember) {
      bestMember = group.bestTorrent
    }

    if (bestMember) {
      logger.info({
        title: bestMember.title,
        seeders: bestMember.seeders,
        size: bestMember.size,
        indexer: bestMember.indexer,
        hasMagnetUrl: !!bestMember.magnetUri,
        hasDownloadUrl: !!bestMember.downloadUrl,
        magnetUrlType: bestMember.magnetUri?.startsWith('magnet:') ? 'direct' : bestMember.magnetUri ? 'proxy' : 'none'
      }, 'Selected best torrent')
    } else {
      logger.warn({ group: group.normalizedTitle }, 'No best torrent found for group')
    }

    if (isDebug && bestMember) {
      logger.debug({
        subscriptionId: subscription.id,
        group: group.normalizedTitle,
        selectedTorrent: {
          title: bestMember.title,
          seeders: bestMember.seeders,
          size: bestMember.size,
          indexer: bestMember.indexer,
          parsedQuality: bestMember.parsed.quality ?? 'unknown',
          parsedSource: bestMember.parsed.source ?? 'unknown',
        },
        qualityProfile: qualityProfile?.preferences?.[0] ?? 'none (fallback to best seeders)',
      }, 'Best torrent selection (debug)')
    }

    if (!bestMember) {
      return false
    }

    if (!bestMember.infoHash || bestMember.infoHash.trim() === '') {
      logger.warn({
        group: group.normalizedTitle,
        title: bestMember.title,
        indexer: bestMember.indexer
      }, 'Skipping torrent - no infoHash available')
      return false
    }

    // Check if torrent is blacklisted
    const isBlacklisted = await this.torrentBlacklistService.isBlacklisted(bestMember.infoHash)
    if (isBlacklisted) {
      logger.info({
        group: group.normalizedTitle,
        infoHash: bestMember.infoHash,
      }, 'Skipping blacklisted torrent')
      if (isDebug) {
        logger.debug({
          subscriptionId: subscription.id,
          group: group.normalizedTitle,
          infoHash: bestMember.infoHash,
          step: 'blacklist_check',
          isBlacklisted,
        }, 'processGroup step: blacklist check (debug)')
        processGroupSteps?.push({ step: 'blacklist_check', success: !isBlacklisted, detail: isBlacklisted ? `Hash ${bestMember.infoHash?.substring(0, 16)} is blacklisted` : undefined })
      }
      return false
    }

    const existingQueue = await this.downloadQueueRepo.findByInfoHash(bestMember.infoHash)
    if (isDebug) {
      logger.debug({
        subscriptionId: subscription.id,
        group: group.normalizedTitle,
        infoHash: bestMember.infoHash,
        step: 'queue_check',
        alreadyQueued: !!existingQueue,
      }, 'processGroup step: queue check (debug)')
      processGroupSteps?.push({ step: 'queue_check', success: !existingQueue, detail: existingQueue ? `Already in queue: ${existingQueue.infoHash?.substring(0, 16)}` : undefined })
    }
    if (existingQueue) {
      return false
    }

    const scene = await this.createSceneFromGroup(group, subscription)
    if (isDebug) {
      logger.debug({
        subscriptionId: subscription.id,
        group: group.normalizedTitle,
        step: 'scene_creation',
        sceneCreated: !!scene,
        sceneId: scene?.id,
      }, 'processGroup step: scene creation (debug)')
      processGroupSteps?.push({ step: 'scene_creation', success: !!scene, detail: scene ? `Scene #${scene.id}` : 'Failed to create scene' })
    }

    if (!scene) {
      return false
    }

    const savePath = await this.getDownloadPath(subscription.id)

    if (!this.adapterProvider.qbitAdapter) {
      return false
    }

    const resolved = await this.resolveDownloadUrl(
      bestMember.magnetUri,
      bestMember.downloadUrl,
      bestMember.guid,
      bestMember.indexerId,
    )

    if (resolved) {
      logger.info({
        group: group.normalizedTitle,
        type: resolved.type,
        url: resolved.type === 'magnet' ? resolved.url.substring(0, 80) + '...' : `torrent file (${resolved.data.length} bytes)`
      }, 'Resolved download URL')

      if (isDebug) {
        logger.debug({
          subscriptionId: subscription.id,
          group: group.normalizedTitle,
          resolvedUrl: {
            type: resolved.type,
            size: resolved.type === 'torrent' ? resolved.data.length : undefined,
            url: resolved.type === 'magnet' ? resolved.url.substring(0, 100) : undefined,
          },
        }, 'Download URL resolution (debug)')
      }
    } else {
      logger.warn({
        group: group.normalizedTitle,
        magnetUrl: bestMember.magnetUri?.substring(0, 50),
        downloadUrl: bestMember.downloadUrl?.substring(0, 50)
      }, 'Failed to resolve download URL')
    }

    if (isDebug) {
      logger.debug({
        subscriptionId: subscription.id,
        group: group.normalizedTitle,
        step: 'url_resolution',
        resolved: !!resolved,
        resolveType: resolved?.type,
      }, 'processGroup step: URL resolution (debug)')
      processGroupSteps?.push({ step: 'url_resolution', success: !!resolved, detail: resolved ? `Type: ${resolved.type}` : 'Failed to resolve download URL' })
    }

    if (!resolved) {
      return false
    }

    const addResult = await this.adapterProvider.qbitAdapter.addTorrent({
      magnetUri: resolved.type === 'magnet' ? resolved.url : undefined,
      torrentData: resolved.type === 'torrent' ? resolved.data : undefined,
      savePath,
      tags: `subscription:${subscription.id}`,
    })

    logger.info({
      group: group.normalizedTitle,
      success: addResult.success,
      message: addResult.message
    }, 'qBit add torrent result')

    if (isDebug) {
      logger.debug({
        subscriptionId: subscription.id,
        group: group.normalizedTitle,
        addResult: addResult,
      }, 'qBittorrent add result (debug)')
    }

    if (!addResult.success) {
      return false
    }

    await this.downloadQueueRepo.create({
      torrentGroupId: null,
      sceneId: scene.id,
      subscriptionId: subscription.id,
      infoHash: bestMember.infoHash,
      torrentName: bestMember.title,
      magnetUri: bestMember.magnetUri ?? null,
      savePath,
      fileSize: bestMember.size,
      maxRetries: 3,
    })

    logger.info({
      group: group.normalizedTitle,
      sceneId: scene.id,
      infoHash: bestMember.infoHash
    }, 'Download queue entry created')

    try {
      await this.enrichmentService.enrichScene(scene.id, group.normalizedTitle, {
        performerId: subscription.performerId ?? undefined,
        studioId: subscription.studioId ?? undefined,
      })

      const updatedScene = await this.sceneRepo.findById(scene.id)
      if (updatedScene && updatedScene.folderPath) {
        // Load scene with relations for NFO generation (performers, studios)
        const sceneWithRelations = await this.sceneRepo.findWithRelations(scene.id)
        this.nfoGenerator.generate(sceneWithRelations ?? updatedScene)
      }
    } catch (error) {
      logger.warn({ sceneId: scene.id, error }, 'Metadata enrichment failed (non-fatal)')
    }

    return true
  }

  private async createSceneFromGroup(
    group: TorrentGroup,
    subscription: Subscription,
  ): Promise<{ id: number } | null> {
    const slug = this.generateSlug(group.normalizedTitle)
    const title = group.originalTitle || group.normalizedTitle

    // Try to find existing scene by slug first
    const [existing] = await this.db
      .select()
      .from(scenes)
      .where(eq(scenes.slug, slug))
      .limit(1)

    if (existing) {
      // Scene already exists, check if performer is already linked
      if (subscription.performerId) {
        const [existingLink] = await this.db
          .select()
          .from(scenePerformers)
          .where(
            // Use and() for compound where
            and(
              eq(scenePerformers.sceneId, existing.id),
              eq(scenePerformers.performerId, subscription.performerId)
            )
          )
          .limit(1)

        if (!existingLink) {
          await this.db.insert(scenePerformers).values({
            sceneId: existing.id,
            performerId: subscription.performerId,
          })
        }
      }

      if (subscription.studioId) {
        const [existingStudioLink] = await this.db
          .select()
          .from(sceneStudios)
          .where(
            and(
              eq(sceneStudios.sceneId, existing.id),
              eq(sceneStudios.studioId, subscription.studioId)
            )
          )
          .limit(1)

        if (!existingStudioLink) {
          await this.db.insert(sceneStudios).values({
            sceneId: existing.id,
            studioId: subscription.studioId,
          })
        }
      }

      // Insert torrent_group record for existing scene
      const best = group.bestTorrent
      await this.db.insert(torrentGroups).values({
        normalizedTitle: group.normalizedTitle,
        originalTitle: group.originalTitle ?? null,
        sceneId: existing.id,
        subscriptionId: subscription.id,
        bestTorrentHash: best?.infoHash ?? '',
        memberCount: group.memberCount,
        sourceIndexers: group.sourceIndexers,
        status: 'accepted',
        quality: best?.parsed?.quality ?? '',
        source: 'prowlarr',
        size: best?.size ?? 0,
        seeders: best?.seeders ?? 0,
      }).onConflictDoNothing()

      return existing
    }

    // Create new scene
    const [scene] = await this.db.insert(scenes).values({
      title,
      slug,
      status: 'discovered',
    }).returning()

    if (!scene) return null

    if (subscription.performerId) {
      await this.db.insert(scenePerformers).values({
        sceneId: scene.id,
        performerId: subscription.performerId,
      })
    }

    if (subscription.studioId) {
      await this.db.insert(sceneStudios).values({
        sceneId: scene.id,
        studioId: subscription.studioId,
      })
    }

    // Insert torrent_group record for new scene
    const newBest = group.bestTorrent
    await this.db.insert(torrentGroups).values({
      normalizedTitle: group.normalizedTitle,
      originalTitle: group.originalTitle ?? null,
      sceneId: scene.id,
      subscriptionId: subscription.id,
      bestTorrentHash: newBest?.infoHash ?? '',
      memberCount: group.memberCount,
      sourceIndexers: group.sourceIndexers,
      status: 'accepted',
      quality: newBest?.parsed?.quality ?? '',
      source: 'prowlarr',
      size: newBest?.size ?? 0,
      seeders: newBest?.seeders ?? 0,
    }).onConflictDoNothing()

    return scene
  }

  private async getDownloadPath(_subscriptionId: number): Promise<string> {
    const downloadPathSetting = await this.settingsRepo.findByKey('download_path')
    return downloadPathSetting?.value ?? '/downloads'
  }

  private async resolveDownloadUrl(
    magnetUrl: string | null | undefined,
    downloadUrl: string | null | undefined,
    guid: string | null | undefined,
    indexerId: number | null | undefined,
  ): Promise<{ type: 'magnet'; url: string } | { type: 'torrent'; data: Buffer } | null> {
    // Scenario A: magnetUrl is already a real magnet link
    if (magnetUrl && magnetUrl.startsWith('magnet:')) {
      return { type: 'magnet', url: magnetUrl }
    }

    // Scenario B: magnetUrl is a proxy URL → resolve it
    if (magnetUrl && magnetUrl.startsWith('http')) {
      const resolved = await this.resolveProxyUrl(magnetUrl)
      if (resolved) return resolved
    }

    // Scenario C: downloadUrl is a proxy URL → resolve it
    if (downloadUrl && downloadUrl.startsWith('http')) {
      const resolved = await this.resolveProxyUrl(downloadUrl)
      if (resolved) return resolved
    }

    // Scenario D: No URLs, build from guid + indexerId
    if (guid && indexerId && this.adapterProvider.prowlarrAdapter) {
      const apiKey = this.adapterProvider.prowlarrAdapter.connection.apiKey
      if (apiKey) {
        const proxyUrl = `${this.adapterProvider.prowlarrAdapter.connection.url.replace(/\/$/, '')}/api/v1/indexer/${indexerId}/download?guid=${encodeURIComponent(guid)}&apikey=${apiKey}`
        const resolved = await this.resolveProxyUrl(proxyUrl)
        if (resolved) return resolved
      }
    }

    return null
  }

  private async resolveProxyUrl(proxyUrl: string): Promise<{ type: 'magnet'; url: string } | { type: 'torrent'; data: Buffer } | null> {
    try {
      const response = await fetch(proxyUrl, {
        method: 'GET',
        redirect: 'manual', // Don't follow redirects — we want the Location header
        signal: AbortSignal.timeout(15000),
      })

      // Check for redirect (301/302) with Location header
      const location = response.headers.get('location')
      logger.debug({
        proxyUrl: proxyUrl.substring(0, 80),
        status: response.status,
        location: location?.substring(0, 80)
      }, 'Proxy URL resolved')
      if (location) {
        if (location.startsWith('magnet:')) {
          return { type: 'magnet', url: location }
        }
        if (location.startsWith('http')) {
          // It's a redirect to a .torrent file — download it
          const torrentResponse = await fetch(location, {
            signal: AbortSignal.timeout(30000),
          })
          if (torrentResponse.ok) {
            const buffer = Buffer.from(await torrentResponse.arrayBuffer())
            return { type: 'torrent', data: buffer }
          }
        }
      }

      // If response is 200 with content-type application/x-bittorrent
      const contentType = response.headers.get('content-type') ?? ''
      if (response.ok && contentType.includes('bittorrent')) {
        const buffer = Buffer.from(await response.arrayBuffer())
        return { type: 'torrent', data: buffer }
      }

      return null
    } catch {
      logger.warn({ proxyUrl: proxyUrl.substring(0, 80) }, 'Proxy URL resolution failed')
      return null
    }
  }

  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 100)
  }
}

function formatSize(bytes: number | undefined): string {
  if (!bytes) return 'Unknown'
  const gb = bytes / (1024 * 1024 * 1024)
  if (gb >= 1) return `${gb.toFixed(1)} GB`
  const mb = bytes / (1024 * 1024)
  return `${mb.toFixed(0)} MB`
}
