/**
 * Parses torrent titles to extract structured metadata.
 * Extracts quality, source, date, and performs title normalization.
 */

export interface ParsedTorrent {
  normalizedTitle: string
  quality: string | null
  source: string | null
  date: string | null
  performers: string[]
  studios: string[]
  sceneCode: string | null
}

const QUALITY_PATTERNS = [
  { pattern: /\b(2160[pP]|4[kK])\b/, value: '2160p' },
  { pattern: /\b(1080[pP])\b/, value: '1080p' },
  { pattern: /\b(720[pP])\b/, value: '720p' },
  { pattern: /\b(480[pP])\b/, value: '480p' },
] as const

const SOURCE_PATTERNS = [
  { pattern: /\b(WEB[-\s]?DL)\b/i, value: 'WEB-DL' },
  { pattern: /\b(Blu[Rr]ay)\b/i, value: 'BluRay' },
  { pattern: /\b(WEB[-\s]?Rip)\b/i, value: 'WEBRip' },
  { pattern: /\b(HDTV)\b/i, value: 'HDTV' },
  { pattern: /\b(DVD)\b/i, value: 'DVD' },
] as const

const DATE_PATTERNS = [
  { pattern: /\b(\d{4})[-.](\d{2})[-.](\d{2})\b/, format: 'YYYY-MM-DD' },
  { pattern: /\b(\d{2})[-.](\d{2})[-.](\d{4})\b/, format: 'DD.MM.YYYY' },
  { pattern: /\b(\d{2})[-.\s](\d{2})[-.\s](\d{2})\b/, format: 'YY-MM-DD' },
] as const

const PERFORMER_EXTRACTORS = [
  /^(.+?)\s*-\s*.+/,
  /^(.+?)\s*_\s*.+/,
]

// Scene code patterns for adult industry torrents
const SCENE_CODE_PATTERNS = [
  // Studio codes with number: SEXART-1234, BFFS-567, NFB-2026
  /([A-Z]{2,6}-\d{2,5})\b/,
  // Date-stamped scene codes: NFB-2026-01-09
  /([A-Z]{2,6}-\d{4}-\d{2}-\d{2})\b/,
  // Legacy date format: ABC-20240109
  /([A-Z]{2,6}-\d{8})\b/,
  // Simple codes: ABC12345
  /\b([A-Z]{3,6}\d{4,6})\b/,
] as const

/**
 * Extracts standardized scene codes from torrent titles.
 * Returns uppercase code for consistent comparison.
 * Common patterns:
 *   - Studio-date: NFB-2026-01-09
 *   - Studio-number: SEXART-1234, BFFS-567
 *   - Legacy: ABC-20240109
 */
export function extractSceneCode(title: string): string | null {
  const workingTitle = title.toUpperCase()

  for (const pattern of SCENE_CODE_PATTERNS) {
    const match = workingTitle.match(pattern)
    if (match) {
      // Ensure proper format: uppercase letters followed by dash/digits
      const code = match[1]!.toUpperCase()
      // Validate it's a real code (not a random alphanumeric string)
      if (code.length >= 5 && /[A-Z]+-\d+/.test(code)) {
        return code
      }
    }
  }

  return null
}

export function parseTorrentTitle(title: string): ParsedTorrent {
  let workingTitle = title.trim()

  const quality = extractQuality(workingTitle)
  workingTitle = removeQualityTags(workingTitle)

  const source = extractSource(workingTitle)
  workingTitle = removeSourceTags(workingTitle)

  const date = extractDate(workingTitle)
  workingTitle = removeDateTags(workingTitle)

  const { performers, studios } = extractEntities(workingTitle)
  const normalizedTitle = normalizeTitle(workingTitle)

  // Extract scene code before stripping other patterns
  const sceneCode = extractSceneCode(title)

  return {
    normalizedTitle,
    quality,
    source,
    date,
    performers,
    studios,
    sceneCode,
  }
}

function extractQuality(title: string): string | null {
  for (const { pattern, value } of QUALITY_PATTERNS) {
    if (pattern.test(title)) {
      return value
    }
  }
  return null
}

function extractSource(title: string): string | null {
  for (const { pattern, value } of SOURCE_PATTERNS) {
    if (pattern.test(title)) {
      return value
    }
  }
  return null
}

function extractDate(title: string): string | null {
  for (const { pattern, format } of DATE_PATTERNS) {
    const match = title.match(pattern)
    if (match) {
      if (format === 'YYYY-MM-DD') {
        return `${match[1]}-${match[2]}-${match[3]}`
      } else if (format === 'DD.MM.YYYY') {
        return `${match[3]}-${match[2]}-${match[1]}`
      } else if (format === 'YY-MM-DD') {
        const year = parseInt(match[1]!, 10)
        const fullYear = year >= 70 ? 1900 + year : 2000 + year
        return `${fullYear}-${match[2]!}-${match[3]!}`
      }
    }
  }
  return null
}

function removeQualityTags(title: string): string {
  let result = title
  for (const { pattern } of QUALITY_PATTERNS) {
    result = result.replace(pattern, '')
  }
  result = result.replace(/\b(4k)\b/gi, '')
  return result
}

function removeSourceTags(title: string): string {
  let result = title
  for (const { pattern } of SOURCE_PATTERNS) {
    result = result.replace(pattern, '')
  }
  return result
}

function removeDateTags(title: string): string {
  let result = title
  for (const { pattern } of DATE_PATTERNS) {
    result = result.replace(pattern, '')
  }
  return result.replace(/\b\d{4}[-.]?\d{2}[-.]?\d{2}\b/g, '').trim()
}

// Noise tags commonly found in porn torrent titles (release groups, codecs, etc.)
const NOISE_TAGS = [
  /\bXXX\b/gi,
  /\bMP4\b/gi,
  /\bMKV\b/gi,
  /\bAV1\b/gi,
  /\bHEVC\b/gi,
  /\bx265\b/gi,
  /\bx264\b/gi,
  /\bP2P\b/gi,
  /\bPRT\b/gi,
  /\bWRB\b/gi,
  /\bKTR\b/gi,
  /\bN1C\b/gi,
  /\bBTM\b/gi,
  /\bXC\b/gi,
  /\bSD\b/gi,
  /\bXLeech\b/gi,
  /\bKLEENEX\b/gi,
  /\bVERTICAL\b/gi,
  /\brq\b/gi,
  /\bNEW\b/gi,
  /\bFULL HD\b/gi,
  /\bSD(?:XXX|xxx)\b/gi,
  /\b\w{2,5}mp4\b/gi,   // matches things like "rqmp4", "xxxmp4"
  /\.mp4\b/gi,
  /\.mkv\b/gi,
]

// Upload platform prefixes - strip these as same scene appears on multiple platforms
// NOTE: FantasyPOV, MrLuckyLife, MrLuckyRaw, Teenikini are SERIES names, NOT platforms - keep them
const PLATFORM_PREFIXES = [
  /\bOnlyFans\s+\d{4}\s*/gi,      // "OnlyFans 2025"
  /\bOnlyFans\s+\d{2}\s+\d{2}\s+\d{2}\s*/gi,  // "OnlyFans 25 07 17"
  /\bOnlyFans\s*/gi,               // "OnlyFans"
  /\bManyVids\s+\d{2}\s+\d{2}\s+\d{2}\s*/gi,  // "ManyVids 25 10 10"
  /\bManyVids\s*/gi,               // "ManyVids"
]

/**
 * Extract the "core title" from a torrent title for similarity comparison.
 * Keeps series names and dates (they differentiate scenes).
 * Strips only: platform labels, performer names, quality/codec, URLs, noise.
 */
export function extractCoreTitle(
  title: string,
  performerNames: string[] = [],
): string {
  let result = title.trim()

  // 1. Strip URLs (including malformed ones like "httpslulustream com...")
  result = result.replace(/https?:\/\/\S+/gi, ' ')
  result = result.replace(/\bhttps?\s+\S+/gi, ' ')

  // Strip "NEW" glued to next word: "NEWJade" -> " Jade"
  result = result.replace(/^NEW(?=[A-Z])/gi, ' ')

  // 2. Handle bracketed content carefully — keep scene descriptions, strip pure tags
  // Remove brackets that contain only uppercase short tags (release groups, labels)
  result = result.replace(/\[([A-Z0-9]{1,10})\]/g, ' ')
  // Remove brackets with known noise patterns
  result = result.replace(/\[(?:\d{4}p?|AV1|xFans|SD)\]/gi, ' ')
  // Keep other bracketed content (may contain scene descriptions)
  // Just remove the brackets themselves
  result = result.replace(/[\[\]]/g, ' ')

  // 3. Handle parentheses — keep content, just remove parens
  result = result.replace(/[()]/g, ' ')

  // 4. Strip noise tags (reuse existing NOISE_TAGS)
  for (const pattern of NOISE_TAGS) {
    result = result.replace(pattern, ' ')
  }

  // 5. Strip platform prefixes (OnlyFans, ManyVids) — but NOT series names
  for (const pattern of PLATFORM_PREFIXES) {
    result = result.replace(pattern, ' ')
  }

  // 6. Strip quality tags (720p, 1080p, etc.) — already done by NOISE_TAGS for some,
  //    but also strip standalone resolution numbers that survive
  result = result.replace(/\b(2160|1080|720|480)\s*p?\b/gi, ' ')

  // 7. Strip performer names (case-insensitive, whole phrase)
  for (const name of performerNames) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    result = result.replace(new RegExp('\\b' + escaped + '\\b', 'gi'), ' ')
  }

  // 9. General cleanup
  result = result
    .replace(/\.{3,}/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/_/g, ' ')
    .replace(/\./g, ' ')
    .replace(/-+/g, ' ')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  // 10. Strip leading connector words (artifact from performer stripping)
  result = result.replace(/^(And|With|Featuring| Ft)\s+/gi, '')

  // 11. Strip single-character trailing tokens (Knaben truncation artifacts)
  result = result.replace(/\s+[a-zA-Z]\s*$/g, '')

  // 12. Strip "aka" aliases (2-word then 1-word)
  result = result.replace(/\baka\s+[A-Za-z]+\s+[A-Za-z]+/gi, '')
  result = result.replace(/\baka\s+[A-Za-z]+/gi, '')

  // 13. Strip streaming site spam artifacts (before URL stripping)
  result = result.replace(/\bWATCH\s+AND\s+DOWNLOAD\b.*$/gi, '')
  result = result.replace(/\bDOWNLOAD\s+\d{3,4}[Pp]\s+QUALITY\b.*$/gi, '')
  result = result.replace(/\bWATCH\b.*$/gi, '') // standalone WATCH at end
  result = result.replace(/\bQUALITY\b/gi, '')

  // 14. Strip MyPornClub/streaming artifacts
  result = result.replace(/\bnn\b/g, ' ') // newline artifacts "nn"
  result = result.replace(/\brn\b/g, ' ') // newline artifacts "rn"
  result = result.replace(/\bWatchDownload\b/gi, ' ') // spam prefix
  result = result.replace(/\bJoin to our Telegram.*$/gi, '') // telegram spam
  result = result.replace(/\bPLEASE CLICK.*$/gi, '') // click spam
  result = result.replace(/\bWATCH FULL VIDEO.*$/gi, '') // spam
  result = result.replace(/\bFind and join.*$/gi, '') // spam
  result = result.replace(/\bPlease watch through.*$/gi, '') // spam
  result = result.replace(/\bhd\b/gi, ' ') // standalone "hd"

  // Final cleanup
  result = result.replace(/\s{2,}/g, ' ').trim()

  return result
}

function normalizeTitle(title: string): string {
  let result = title
    .replace(/\[.*?\]/g, ' ')
    .replace(/\(.*?\)/g, ' ')

  // Remove noise tags
  for (const pattern of NOISE_TAGS) {
    result = result.replace(pattern, ' ')
  }

  return result
    .replace(/\.{3,}/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/_/g, ' ')
    .replace(/\./g, ' ')
    .replace(/-+/g, ' ')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractEntities(title: string): { performers: string[]; studios: string[] } {
  const performers: string[] = []
  const studios: string[] = []

  const parts = title.split(/[-_]|[\/\\]/).map((p) => p.trim()).filter(Boolean)

  for (const part of parts) {
    const cleanPart = part.replace(/^\d+\s*/, '').trim()
    if (cleanPart.length > 2 && cleanPart.length < 50) {
      const words = cleanPart.split(/\s+/)
      const firstWord = words[0]
      if (firstWord && /^[A-Z]/.test(cleanPart) && !/\d/.test(firstWord)) {
        if (words.length <= 3 && words.every((w) => /^[A-Za-z]/.test(w))) {
          if (!isQualityTag(cleanPart) && !isSourceTag(cleanPart)) {
            const hasKnownStudio = checkKnownStudio(cleanPart)
            if (hasKnownStudio) {
              studios.push(cleanPart)
            } else {
              performers.push(cleanPart)
            }
          }
        }
      }
    }
  }

  return {
    performers: [...new Set(performers)],
    studios: [...new Set(studios)],
  }
}

function isQualityTag(str: string): boolean {
  const qualityTags = ['2160p', '1080p', '720p', '480p', '4k', 'uhd']
  return qualityTags.some((tag) => str.toLowerCase().includes(tag))
}

function isSourceTag(str: string): boolean {
  const sourceTags = ['web-dl', 'webrip', 'bluray', 'hdtv', 'dvd']
  return sourceTags.some((tag) => str.toLowerCase().includes(tag))
}

function checkKnownStudio(name: string): boolean {
  const knownStudios = [
    'brazzers', 'realitykings', 'digitalplayground', 'naughtyamerica',
    'bangbros', 'mofos', 'vivid', 'penthouse',
  ]
  const lower = name.toLowerCase()
  return knownStudios.some((studio) => lower.includes(studio))
}