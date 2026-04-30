/**
 * Shared matching constants.
 * Dual thresholds: one for text (Jaccard), one for embedding.
 */

/** Default Jaccard similarity threshold (text mode) */
export const DEFAULT_TEXT_THRESHOLD = 0.40

/** Default embedding cosine similarity threshold */
export const DEFAULT_EMBEDDING_THRESHOLD = 0.55

/** Default embedding model */
export const DEFAULT_EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2'

/** Available embedding models for @huggingface/transformers */
export const EMBEDDING_MODEL_OPTIONS = [
  { value: 'Xenova/all-MiniLM-L6-v2', label: 'MiniLM-L6 (22MB)', description: 'Hızlı, genel amaçlı' },
  { value: 'Xenova/bge-small-en-v1.5', label: 'BGE Small (67MB)', description: 'Hızlı, kaliteli' },
  { value: 'Xenova/gte-small', label: 'GTE Small (67MB)', description: 'Hızlı, genel amaçlı' },
  { value: 'Xenova/all-mpnet-base-v2', label: 'MPNet Base (418MB)', description: 'Yüksek kalite, yavaş' },
] as const


