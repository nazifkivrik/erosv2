/**
 * Torrent title similarity service.
 * Primary: embedding-based cosine similarity via @huggingface/transformers
 * Fallback: Jaccard token similarity
 *
 * Before comparison, titles are deeply cleaned to produce "core title":
 * - Strip URLs
 * - Strip studio/site prefixes (OnlyFans, ManyVids, FantasyPOV, etc.)
 * - Strip date prefixes (2025, 25 07 17, etc.)
 * - Strip performer names (from subscription)
 * - Strip single-character trailing tokens (Knaben artifacts)
 *
 * NOTE: Threshold should be passed from caller (e.g., torrent-grouping-service)
 * which reads it from settings. This module does not access settings directly.
 */

import pino from 'pino'
import { DEFAULT_EMBEDDING_THRESHOLD, DEFAULT_EMBEDDING_MODEL } from './matching-constants'

const logger = pino({ name: 'similarity-service' })

// --- Embedding-based similarity (lazy loaded) ---
let pipeline: any = null
let pipelinePromise: Promise<any> | null = null
let currentModel: string | null = null
let embeddingDisabled = process.env.DISABLE_EMBEDDING === '1'

async function getPipeline(modelName: string): Promise<any> {
  if (embeddingDisabled) return null
  if (pipeline && currentModel === modelName) return pipeline
  if (!pipelinePromise) {
    pipelinePromise = loadModel(modelName)
  }
  return pipelinePromise
}

async function loadModel(modelName: string): Promise<any> {
  // Dispose existing pipeline if model changed
  if (pipeline && currentModel !== modelName) {
    try { if (typeof pipeline.dispose === 'function') pipeline.dispose() } catch {}
    pipeline = null
  }

  try {
    const { pipeline: createPipeline } = await import('@huggingface/transformers')
    logger.info({ model: modelName }, 'Loading embedding model...')
    pipeline = await createPipeline('feature-extraction', modelName, {
      dtype: 'fp32',
    })
    currentModel = modelName
    logger.info({ model: modelName }, 'Embedding model loaded successfully')
    return pipeline
  } catch (error) {
    logger.warn({ error: (error as Error).message }, 'Failed to load embedding model, will use Jaccard fallback')
    pipeline = null
    pipelinePromise = null
    embeddingDisabled = true
    return null
  } finally {
    pipelinePromise = null
  }
}

// Cache embeddings to avoid recomputation (bounded to 500 entries, FIFO eviction)
const MAX_CACHE_SIZE = 500
const embeddingCache = new Map<string, number[]>()

function cacheSet(key: string, value: number[]): void {
  if (embeddingCache.size >= MAX_CACHE_SIZE) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const firstKey = embeddingCache.keys().next().value as string
    embeddingCache.delete(firstKey)
  }
  embeddingCache.set(key, value)
}

async function getEmbedding(text: string, modelName: string): Promise<number[] | null> {
  if (embeddingCache.has(text)) return embeddingCache.get(text)!

  try {
    const pipe = await getPipeline(modelName)
    if (!pipe) return null

    const result = await pipe(text, { pooling: 'mean', normalize: true })
    const embedding = result.tolist()[0] as number[]
    cacheSet(text, embedding)
    return embedding
  } catch (error) {
    logger.debug({ error: (error as Error).message, text: text.substring(0, 50) }, 'Embedding failed')
    return null
  }
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!
    normA += a[i]! * a[i]!
    normB += b[i]! * b[i]!
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

// --- Jaccard Token Similarity ---
function jaccardSimilarity(a: string, b: string): number {
  const tokensA = new Set(a.toLowerCase().split(/\s+/).filter(t => t.length > 1))
  const tokensB = new Set(b.toLowerCase().split(/\s+/).filter(t => t.length > 1))

  if (tokensA.size === 0 && tokensB.size === 0) return 1.0
  if (tokensA.size === 0 || tokensB.size === 0) return 0.0

  let intersection = 0
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection++
  }

  const union = tokensA.size + tokensB.size - intersection
  return intersection / union
}

// --- Public API ---

export interface SimilarityOptions {
  /** Performer names to strip from titles before comparison */
  performerNames?: string[]
  /** Similarity threshold (0-1) */
  threshold?: number
  /** Method override: 'embedding' | 'jaccard' | 'auto' */
  method?: 'embedding' | 'jaccard' | 'auto'
  /** Embedding model to use (defaults to DEFAULT_EMBEDDING_MODEL) */
  embeddingModel?: string
}

/**
 * Compute similarity between two already-cleaned core titles.
 * Tries embedding-based similarity first, falls back to Jaccard.
 */
export async function computeSimilarity(
  coreTitleA: string,
  coreTitleB: string,
  options: SimilarityOptions = {},
): Promise<number> {
  const { threshold = DEFAULT_EMBEDDING_THRESHOLD, method = 'auto', embeddingModel = DEFAULT_EMBEDDING_MODEL } = options

  if (coreTitleA === coreTitleB) return 1.0
  if (coreTitleA.length === 0 || coreTitleB.length === 0) return 0.0

  if (method !== 'jaccard') {
    const [embA, embB] = await Promise.all([
      getEmbedding(coreTitleA, embeddingModel),
      getEmbedding(coreTitleB, embeddingModel),
    ])

    if (embA && embB) {
      const score = cosineSimilarity(embA, embB)
      logger.debug({
        a: coreTitleA.substring(0, 40),
        b: coreTitleB.substring(0, 40),
        method: 'embedding',
        score: score.toFixed(3),
      }, 'Similarity computed')
      return score
    }
  }

  // Fallback to Jaccard
  const score = jaccardSimilarity(coreTitleA, coreTitleB)
  logger.debug({
    a: coreTitleA.substring(0, 40),
    b: coreTitleB.substring(0, 40),
    method: 'jaccard',
    score: score.toFixed(3),
  }, 'Similarity computed (Jaccard fallback)')

  return score
}

/**
 * Check if two core titles are similar enough to be grouped.
 */
export async function areSimilar(
  coreTitleA: string,
  coreTitleB: string,
  options: SimilarityOptions = {},
): Promise<boolean> {
  const { threshold = DEFAULT_EMBEDDING_THRESHOLD } = options
  const score = await computeSimilarity(coreTitleA, coreTitleB, options)
  return score >= threshold
}

/**
 * Clear the embedding cache (call when done with a batch).
 */
export function clearSimilarityCache(): void {
  embeddingCache.clear()
}