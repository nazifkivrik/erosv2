/**
 * LLM-based torrent selection service.
 * Supports Ollama, OpenAI, and Gemini providers.
 *
 * Used to select the best torrent from a list of candidates based on quality preferences.
 */

import pino from 'pino'
import type { SettingsRepository } from '@/repositories/settings-repository'

const logger = pino({ name: 'llm-title-matcher' })

// Settings keys
const LLM_MATCHING_ENABLED_KEY = 'llm_matching_enabled'
const LLM_MODE_KEY = 'llm_mode'
const LLM_MODEL_KEY = 'llm_local_model'
const LLM_ENDPOINT_KEY = 'llm_endpoint'
const LLM_PROVIDER_KEY = 'llm_provider'
const LLM_API_KEY_KEY = 'llm_api_key'

// Defaults
const DEFAULT_LLM_ENDPOINT = 'http://localhost:11434'
const DEFAULT_LLM_MODEL = 'llama3.2'
const EXTERNAL_TIMEOUT_MS = 15_000

export interface TorrentCandidate {
  title: string
  seeders: number
  size: string        // e.g. "1.2 GB"
  quality: string     // e.g. "1080p", "2160p", "720p"
  source: string      // e.g. "WEB-DL", "BluRay", "WEBRip"
  indexer: string     // e.g. "Empornium", "Pornolab"
}

export interface QualityPreference {
  quality: string     // e.g. "1080p"
  source: string      // e.g. "webdl"
  minSeeders: number
  maxSizeGB: number
  priority: number
}

export interface LlmSelectionResult {
  selectedIndex: number
  confidence: number
  reason: string
}

export interface LlmTitleMatcher {
  selectBest(candidates: TorrentCandidate[], preferences: QualityPreference[]): Promise<LlmSelectionResult>
  clearCache(): void
}

// --- Prompt building ---

function buildSelectionPrompt(candidates: TorrentCandidate[], preferences: QualityPreference[]): string {
  const candidateLines = candidates.map((c, i) =>
    `${i}: "${c.title}" | Seeders: ${c.seeders} | Size: ${c.size} | Quality: ${c.quality} | Source: ${c.source} | Indexer: ${c.indexer}`
  ).join('\n')

  if (preferences.length === 0) {
    return `You are selecting the best torrent to download. Here are the candidates:

${candidateLines}

No specific quality preferences set. Select the best torrent considering: video quality (2160p > 1080p > 720p > 480p), source quality (BluRay > WEB-DL > WEBRip), number of seeders, and reasonable file size.

Respond with JSON only: {"best_index": 0, "confidence": 0.9, "reason": "Best quality match with good seeder count"}`
  }

  const preferenceLines = preferences
    .sort((a, b) => a.priority - b.priority)
    .map(p => `${p.priority}. ${p.quality} ${p.source} (min ${p.minSeeders} seeders, max ${p.maxSizeGB} GB)`)
    .join('\n')

  return `You are selecting the best torrent to download. Here are the candidates:

${candidateLines}

Quality preferences (in priority order):
${preferenceLines}

Select the best torrent that matches the quality preferences. Prefer higher quality, more seeders, and smaller size within the same quality tier.

Respond with JSON only: {"best_index": 0, "confidence": 0.9, "reason": "Best quality match with good seeder count"}`
}

// --- Provider implementations ---

type ProviderType = 'ollama' | 'openai' | 'gemini'

interface ProviderResponse {
  content: string
}

async function callOllama(endpoint: string, model: string, prompt: string, apiKey?: string): Promise<ProviderResponse> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`
  }

  const response = await fetch(`${endpoint}/api/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      stream: false,
    }),
  })

  if (!response.ok) {
    throw new Error(`Ollama API error: ${response.status}`)
  }

  const data = await response.json() as { message?: { content?: string } }
  return { content: data.message?.content ?? '' }
}

async function callOpenAI(endpoint: string, model: string, prompt: string, apiKey: string): Promise<ProviderResponse> {
  // Support custom endpoint path (user can include /v1/chat/completions or just base URL)
  const url = endpoint.includes('/v1/chat/completions')
    ? endpoint
    : `${endpoint.replace(/\/$/, '')}/v1/chat/completions`

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
    }),
  })

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`)
  }

  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
  return { content: data.choices?.[0]?.message?.content ?? '' }
}

async function callGemini(endpoint: string, model: string, prompt: string, apiKey: string): Promise<ProviderResponse> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  })

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`)
  }

  const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }
  return { content: data.candidates?.[0]?.content?.parts?.[0]?.text ?? '' }
}

async function callExternalProvider(
  provider: ProviderType,
  endpoint: string,
  model: string,
  prompt: string,
  apiKey?: string
): Promise<ProviderResponse> {
  switch (provider) {
    case 'ollama':
      return callOllama(endpoint, model, prompt, apiKey)
    case 'openai':
      return callOpenAI(endpoint, model, prompt, apiKey || '')
    case 'gemini':
      return callGemini(endpoint, model, prompt, apiKey || '')
  }
}

function fallbackResult(): LlmSelectionResult {
  return { selectedIndex: 0, confidence: 0, reason: 'fallback' }
}

async function externalSelection(
  candidates: TorrentCandidate[],
  preferences: QualityPreference[],
  provider: ProviderType,
  endpoint: string,
  model: string,
  apiKey?: string
): Promise<LlmSelectionResult> {
  const start = Date.now()
  const prompt = buildSelectionPrompt(candidates, preferences)

  logger.debug({ provider, endpoint, model, candidateCount: candidates.length, promptLength: prompt.length, prompt }, 'External LLM: full selection prompt')

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), EXTERNAL_TIMEOUT_MS)

  try {
    const response = await callExternalProvider(provider, endpoint, model, prompt, apiKey)
    clearTimeout(timeoutId)

    const content = response.content

    logger.debug({ provider, contentLength: content.length, content: content.substring(0, 500) }, 'External LLM: raw response')

    const jsonMatch = content.match(/\{[^{}]*\}/s)

    if (!jsonMatch) {
      logger.warn({ content: content.substring(0, 100), durationMs: Date.now() - start }, 'External LLM response missing JSON')
      return fallbackResult()
    }

    const parsed = JSON.parse(jsonMatch[0]) as { best_index?: number; confidence?: number; reason?: string }

    if (typeof parsed.best_index !== 'number') {
      logger.warn('External LLM response missing "best_index" field')
      return fallbackResult()
    }

    const selectedIndex = Math.max(0, Math.min(candidates.length - 1, parsed.best_index))
    const confidence = typeof parsed.confidence === 'number'
      ? Math.max(0, Math.min(1, parsed.confidence))
      : 0.5

    logger.debug({
      selectedIndex,
      confidence,
      provider,
      durationMs: Date.now() - start,
    }, 'External selection complete')

    return {
      selectedIndex,
      confidence,
      reason: parsed.reason ?? `External ${provider} selection`,
    }
  } catch (error) {
    clearTimeout(timeoutId)
    if (error instanceof Error && error.name === 'AbortError') {
      logger.warn({ durationMs: Date.now() - start }, 'External LLM API call timed out')
    } else {
      logger.warn({ error: (error as Error).message, durationMs: Date.now() - start }, 'External LLM API call failed')
    }
    return fallbackResult()
  }
}

// --- Main implementation ---

export function createLlmTitleMatcher(settingsRepository: SettingsRepository): LlmTitleMatcher {
  return new LlmTitleMatcherImpl(settingsRepository)
}

class LlmTitleMatcherImpl implements LlmTitleMatcher {
  private cachedModel: string | null = null
  private cachedEndpoint: string | null = null
  private cachedProvider: string | null = null
  private cachedApiKey: string | null = null

  constructor(private readonly settingsRepo: SettingsRepository) {}

  /**
   * Clear all cached settings.
   * Call before each selection run to pick up changes.
   */
  async clearCache(): Promise<void> {
    this.cachedModel = null
    this.cachedEndpoint = null
    this.cachedProvider = null
    this.cachedApiKey = null
  }

  private async getModel(): Promise<string> {
    if (this.cachedModel !== null) return this.cachedModel
    const val = await this.settingsRepo.findByKey(LLM_MODEL_KEY)
    this.cachedModel = val?.value || DEFAULT_LLM_MODEL
    return this.cachedModel
  }

  private async getEndpoint(): Promise<string> {
    if (this.cachedEndpoint !== null) return this.cachedEndpoint
    const val = await this.settingsRepo.findByKey(LLM_ENDPOINT_KEY)
    this.cachedEndpoint = val?.value || DEFAULT_LLM_ENDPOINT
    return this.cachedEndpoint
  }

  private async getProvider(): Promise<ProviderType> {
    if (this.cachedProvider !== null) return this.cachedProvider as ProviderType
    const val = await this.settingsRepo.findByKey(LLM_PROVIDER_KEY)
    const provider = val?.value || 'ollama'
    this.cachedProvider = provider
    return provider as ProviderType
  }

  private async getApiKey(): Promise<string | undefined> {
    if (this.cachedApiKey !== null) return this.cachedApiKey
    const val = await this.settingsRepo.findByKey(LLM_API_KEY_KEY)
    this.cachedApiKey = val?.value || ''
    return this.cachedApiKey || undefined
  }

  /**
   * Select the best torrent from a list of candidates based on quality preferences.
   * Routes to appropriate external provider based on settings.
   */
  async selectBest(candidates: TorrentCandidate[], preferences: QualityPreference[]): Promise<LlmSelectionResult> {
    // Validate inputs
    if (!candidates || candidates.length === 0) {
      return fallbackResult()
    }

    if (candidates.length === 1) {
      return { selectedIndex: 0, confidence: 1, reason: 'Only one candidate available' }
    }

    // Use empty array as default if no preferences — LLM still evaluates candidates
    const effectivePreferences = preferences ?? []

    try {
      const provider = await this.getProvider()
      const model = await this.getModel()
      const endpoint = await this.getEndpoint()
      const apiKey = await this.getApiKey()

      logger.info({ provider, model, candidateCount: candidates.length, hasPreferences: effectivePreferences.length > 0 }, 'LLM selection starting')

      return externalSelection(candidates, effectivePreferences, provider, endpoint, model, apiKey)
    } catch (error) {
      logger.warn({ error: (error as Error).message }, 'LLM selection failed, falling back')
      return fallbackResult()
    }
  }
}
