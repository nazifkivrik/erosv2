/**
 * Filters torrent groups against a user's quality profile.
 */

import pino from 'pino'
import type { QualityPreference } from '@repo/database'
import type { TorrentGroup, TorrentGroupMember } from './torrent-grouping-service'
import { getQualityScore } from './torrent-grouping-service'

const logger = pino({ name: 'quality-filter' })

export interface QualityFilterResult {
  matched: boolean
  matchedPreference: QualityPreference | null
  message: string
}

export function filterGroupByQuality(
  group: TorrentGroup,
  preferences: QualityPreference[],
): QualityFilterResult {
  if (preferences.length === 0) {
    return { matched: false, matchedPreference: null, message: 'No quality preferences defined' }
  }

  const sortedPreferences = [...preferences].sort((a, b) => a.priority - b.priority)

  for (const pref of sortedPreferences) {
    const memberResult = findMatchingMember(group.members, pref)
    if (memberResult) {
      return {
        matched: true,
        matchedPreference: pref,
        message: `Matched: ${pref.quality} ${pref.source} (${pref.minSeeders}+ seeders, max ${pref.maxSizeGB}GB)`,
      }
    }
  }

  const qualityList = sortedPreferences.map((p) => `${p.quality}/${p.source}`).join(', ')
  return {
    matched: false,
    matchedPreference: null,
    message: `No torrent matched any quality preference (${qualityList})`,
  }
}

function findMatchingMember(
  members: TorrentGroupMember[],
  pref: QualityPreference,
): TorrentGroupMember | null {
  const prefQuality = pref.quality.toLowerCase()
  const prefSource = pref.source.toLowerCase()

  for (const member of members) {
    const memberQuality = (member.parsed.quality ?? 'any').toLowerCase()
    const memberSource = (member.parsed.source ?? 'any').toLowerCase()

    if (!matchesQuality(memberQuality, prefQuality)) continue
    if (!matchesSource(memberSource, prefSource)) continue

    const sizeGB = member.size / (1024 * 1024 * 1024)
    if (sizeGB > pref.maxSizeGB) continue

    if (member.seeders < pref.minSeeders) continue

    return member
  }

  return null
}

function matchesQuality(actual: string, expected: string): boolean {
  if (expected === 'any') return true
  return actual === expected
}

function matchesSource(actual: string, expected: string): boolean {
  if (expected === 'any') return true

  const normalizedActual = actual.toLowerCase().replace('-', '').replace('_', '')
  const normalizedExpected = expected.toLowerCase().replace('-', '').replace('_', '')

  if (normalizedActual === normalizedExpected) return true

  const sourceAliases: Record<string, string[]> = {
    webdl: ['web-dl', 'webdl', 'web dl'],
    bluray: ['bluray', 'blu-ray', 'blueray'],
    webrip: ['webrip', 'web-rip'],
    hdtv: ['hdtv'],
    dvd: ['dvd'],
  }

  const aliases = sourceAliases[normalizedExpected] ?? [normalizedExpected]
  return aliases.includes(normalizedActual)
}

export function selectBestFromFiltered(
  group: TorrentGroup,
  preference: QualityPreference,
): TorrentGroupMember | null {
  const members = group.members.filter((m) => {
    const sizeGB = m.size / (1024 * 1024 * 1024)
    return (
      m.seeders >= preference.minSeeders &&
      sizeGB <= preference.maxSizeGB &&
      matchesQuality((m.parsed.quality ?? 'any').toLowerCase(), preference.quality.toLowerCase()) &&
      matchesSource((m.parsed.source ?? 'any').toLowerCase(), preference.source.toLowerCase())
    )
  })

  logger.debug({
    group: group.normalizedTitle,
    preference: { quality: preference.quality, source: preference.source, minSeeders: preference.minSeeders, maxSizeGB: preference.maxSizeGB },
    candidates: group.members.map(m => {
      const sizeGB = m.size / (1024 * 1024 * 1024)
      const accepted = m.seeders >= preference.minSeeders &&
        sizeGB <= preference.maxSizeGB &&
        matchesQuality((m.parsed.quality ?? 'any').toLowerCase(), preference.quality.toLowerCase()) &&
        matchesSource((m.parsed.source ?? 'any').toLowerCase(), preference.source.toLowerCase())
      return {
        title: m.title,
        quality: m.parsed.quality,
        source: m.parsed.source,
        seeders: m.seeders,
        sizeGB: sizeGB.toFixed(2),
        accepted,
      }
    })
  }, 'Quality filter results')

  if (members.length === 0) {
    logger.debug({ group: group.normalizedTitle, reason: 'No members matched quality preference' }, 'Quality filter - no match')
    return null
  }

  return members.reduce((best, current) => {
    const qualityScore = getQualityScore(current.parsed.quality)
    const bestQualityScore = getQualityScore(best.parsed.quality)

    if (qualityScore !== bestQualityScore) {
      return qualityScore > bestQualityScore ? current : best
    }

    return current.seeders > best.seeders ? current : best
  })
}