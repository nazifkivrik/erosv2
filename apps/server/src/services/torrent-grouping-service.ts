/**
 * Groups similar torrents based on normalized title.
 * Applies minimum member count threshold from settings.
 */

import pino from 'pino'
import type { ProwlarrSearchResult } from '@repo/shared-types'
import type { SettingsRepository } from '@/repositories/settings-repository'
import { parseTorrentTitle, extractCoreTitle, type ParsedTorrent } from './torrent-title-parser'
import { areSimilar, computeSimilarity, clearSimilarityCache } from './similarity-service'
import { DEFAULT_TEXT_THRESHOLD, DEFAULT_EMBEDDING_THRESHOLD, DEFAULT_EMBEDDING_MODEL } from './matching-constants'

const logger = pino({ name: 'torrent-grouping' })

export interface TorrentGroup {
  normalizedTitle: string
  originalTitle: string
  members: TorrentGroupMember[]
  memberCount: number
  sourceIndexers: string[]
  bestTorrent: TorrentGroupMember | null
}

export interface TorrentGroupMember {
  title: string
  infoHash: string
  magnetUri: string | null
  size: number
  seeders: number
  leechers: number
  indexer: string
  publishDate: string | null
  downloadUrl: string | null
  parsed: ParsedTorrent
  guid: string | null
  indexerId: number | null
  coreTitle: string  // deeply cleaned title for comparison
  sceneCode: string | null  // extracted scene code for grouping
}

export interface GroupTorrentsOptions {
  minMemberCount?: number
  similarityThreshold?: number
  performerNames?: string[]
  settingsRepo?: SettingsRepository
  /** Matching method: 'embedding' (default), 'jaccard' (force text-only), 'llm' (skip grouping) */
  matchingMethod?: 'embedding' | 'jaccard' | 'llm'
}

/**
 * Read the correct similarity threshold based on matching method.
 * Text mode: text_similarity_threshold (default 0.40)
 * Embedding mode: embedding_similarity_threshold (default 0.55)
 */
async function getThresholdForMethod(
  settingsRepo: SettingsRepository | undefined,
  method: 'text' | 'embedding' | 'llm' | undefined
): Promise<number> {
  if (!settingsRepo) {
    return method === 'text' ? DEFAULT_TEXT_THRESHOLD : DEFAULT_EMBEDDING_THRESHOLD
  }
  try {
    const key = method === 'text' ? 'text_similarity_threshold' : 'embedding_similarity_threshold'
    const setting = await settingsRepo.findByKey(key)
    if (setting?.value) {
      const parsed = parseFloat(setting.value)
      if (!isNaN(parsed) && parsed >= 0 && parsed <= 1) return parsed
    }
  } catch {
    // Fall back to default
  }
  return method === 'text' ? DEFAULT_TEXT_THRESHOLD : DEFAULT_EMBEDDING_THRESHOLD
}

export async function groupTorrents(
  results: ProwlarrSearchResult[],
  options: GroupTorrentsOptions = {},
): Promise<TorrentGroup[]> {
  const { minMemberCount = 3, similarityThreshold: optThreshold, performerNames = [], settingsRepo, matchingMethod } = options

  // Read similarity_threshold from settings at runtime
  const effectiveMethod = matchingMethod === 'jaccard' ? 'text' : (matchingMethod || 'embedding')
  const similarityThreshold = optThreshold ?? await getThresholdForMethod(settingsRepo, effectiveMethod)
  const embeddingModelSetting = settingsRepo ? await settingsRepo.findByKey('embedding_model') : null
  const embeddingModel = embeddingModelSetting?.value || DEFAULT_EMBEDDING_MODEL

  const members: TorrentGroupMember[] = results.map((result) => {
    const parsed = parseTorrentTitle(result.title)
    const coreTitle = extractCoreTitle(result.title, performerNames)
    return {
      title: result.title,
      infoHash: result.infoHash,
      magnetUri: result.magnetUrl ?? null,
      size: result.size,
      seeders: result.seeders,
      leechers: result.leechers,
      indexer: result.indexer,
      publishDate: result.publishDate ?? null,
      downloadUrl: result.downloadUrl ?? null,
      parsed,
      coreTitle,
      sceneCode: parsed.sceneCode,
      guid: result.guid,
      indexerId: result.indexerId,
    }
  })

  logger.info({
    totalResults: results.length,
    coreTitles: members.map(m => ({
      original: m.title.substring(0, 60),
      core: m.coreTitle,
      indexer: m.indexer,
    }))
  }, 'Core titles extracted')

  const groups: Map<string, TorrentGroup> = new Map()

  for (const member of members) {
    // If core title is empty, treat this torrent as a singleton — do not group it
    if (member.coreTitle.trim().length === 0) {
      logger.debug({ title: member.title.substring(0, 60) }, 'Empty core title - treating as singleton')
      continue
    }

    // Use scene code as grouping key when available — high confidence match
    if (member.sceneCode) {
      const sceneKey = `scene:${member.sceneCode.toUpperCase()}`
      await addToGroup(groups, sceneKey, member, similarityThreshold, { bypassFuzzy: true, matchingMethod, embeddingModel })
      continue
    }

    const coreKey = member.coreTitle.toLowerCase().trim()
    await addToGroup(groups, coreKey, member, similarityThreshold, { matchingMethod, embeddingModel })
  }

  logger.info({
    totalGroups: groups.size,
    groups: Array.from(groups.values()).map(g => ({
      title: g.normalizedTitle.substring(0, 60),
      coreTitles: [...new Set(g.members.map(m => m.coreTitle.substring(0, 50)))],
      memberCount: g.memberCount,
      indexers: g.sourceIndexers,
    })).sort((a, b) => b.memberCount - a.memberCount)
  }, 'All groups before min-member filtering')

  const filteredGroups: TorrentGroup[] = []
  for (const group of groups.values()) {
    if (group.memberCount >= minMemberCount) {
      group.bestTorrent = selectBestTorrent(group.members)
      filteredGroups.push(group)
    } else {
      logger.debug({ group: group.normalizedTitle, memberCount: group.memberCount, minRequired: minMemberCount }, 'Group dropped - below minimum member count')
    }
  }

  // Clean up similarity cache after grouping
  clearSimilarityCache()

  return filteredGroups.sort((a, b) => b.memberCount - a.memberCount)
}

// Tiebreaker range: when existing similarity is below threshold but within margin,

async function addToGroup(
  groups: Map<string, TorrentGroup>,
  key: string,
  member: TorrentGroupMember,
  threshold: number,
  options: { bypassFuzzy?: boolean; matchingMethod?: 'embedding' | 'jaccard' | 'llm'; embeddingModel?: string } = {},
): Promise<void> {
  const memberCore = member.coreTitle.toLowerCase().trim()
  let targetGroup: TorrentGroup | undefined
  let targetKey = key

  // Phase 1: Exact match fast-path (no embedding needed)
  for (const [existingKey, group] of groups.entries()) {
    let matched = false

    // Check exact match on key
    if (existingKey === memberCore) {
      matched = true
    }

    // Check exact match against all existing members' core titles
    if (!matched) {
      for (const existingMember of group.members) {
        if (existingMember.coreTitle.toLowerCase().trim() === memberCore) {
          matched = true
          break
        }
      }
    }

    if (matched) {
      // Date conflict check
      const dateConflict = group.members.some(existing => hasDateConflict(existing, member))
      if (dateConflict) {
        continue // skip this group
      }
      targetGroup = group
      targetKey = existingKey
      break
    }
  }

  // Phase 2: Fuzzy match (embedding/Jaccard) against all group members
  // Skip fuzzy matching when scene code provides high-confidence grouping
  if (!targetGroup && !options.bypassFuzzy) {
    for (const [existingKey, group] of groups.entries()) {
      let similar = false
      let similarityScore = 0

      // Compare against the group key
      const computeOptions = options.matchingMethod === 'jaccard' ? { threshold, method: 'jaccard' as const } : { threshold, embeddingModel: options.embeddingModel }
      similarityScore = await computeSimilarity(memberCore, existingKey, computeOptions)
      similar = similarityScore >= threshold

      // Compare against each member's core title
      if (!similar) {
        for (const existingMember of group.members) {
          const existingCore = existingMember.coreTitle.toLowerCase().trim()
          similarityScore = await computeSimilarity(memberCore, existingCore, computeOptions)
          similar = similarityScore >= threshold
          if (similar) break
        }
      }

      if (similar) {
        // Date conflict check before accepting
        const dateConflict = group.members.some(existing => hasDateConflict(existing, member))
        if (dateConflict) {
          logger.debug({
            groupKey: existingKey.substring(0, 40),
            newCore: memberCore.substring(0, 40),
            existingDate: group.members.find(m => m.parsed.date)?.parsed.date,
            newDate: member.parsed.date,
          }, 'Date conflict - skipping fuzzy match')
          continue // skip this group, try next
        }

        targetGroup = group
        targetKey = existingKey
        break
      }

      // Phase 2b: LLM tiebreaker removed — LLM is now used for selection, not grouping
    }
  }

  if (!targetGroup) {
    targetGroup = {
      normalizedTitle: member.parsed.normalizedTitle || member.title.substring(0, 50),
      originalTitle: member.title,
      members: [],
      memberCount: 0,
      sourceIndexers: [],
      bestTorrent: null,
    }
    logger.debug({ key: targetKey.substring(0, 50), coreTitle: member.coreTitle.substring(0, 50) }, 'Created new torrent group')
    groups.set(targetKey, targetGroup)
  }

  const alreadyExists = targetGroup.members.some(
    (m) => m.infoHash === member.infoHash && m.infoHash !== ''
  )
  if (!alreadyExists) {
    targetGroup.members.push(member)
    targetGroup.memberCount = targetGroup.members.length

    if (!targetGroup.sourceIndexers.includes(member.indexer)) {
      targetGroup.sourceIndexers.push(member.indexer)
    }

    targetGroup.originalTitle = targetGroup.originalTitle || member.title
  }
}

function hasDateConflict(memberA: TorrentGroupMember, memberB: TorrentGroupMember): boolean {
  const dateA = memberA.parsed.date
  const dateB = memberB.parsed.date
  if (dateA && dateB && dateA !== dateB) {
    return true
  }
  return false
}

function selectBestTorrent(members: TorrentGroupMember[]): TorrentGroupMember | null {
  if (members.length === 0) return null

  const downloadable = members.filter((m) => m.infoHash && m.infoHash.trim() !== '')
  const pool = downloadable.length > 0 ? downloadable : members

  return pool.reduce((best, current) => {
    const qualityScore = getQualityScore(current.parsed.quality)
    const bestQualityScore = getQualityScore(best.parsed.quality)

    if (qualityScore !== bestQualityScore) {
      return qualityScore > bestQualityScore ? current : best
    }

    if (current.seeders !== best.seeders) {
      return current.seeders > best.seeders ? current : best
    }

    return current.size > best.size ? current : best
  })
}

export function getQualityScore(quality: string | null): number {
  const scores: Record<string, number> = {
    '2160p': 4,
    '1080p': 3,
    '720p': 2,
    '480p': 1,
  }
  return quality ? scores[quality] ?? 0 : 0
}