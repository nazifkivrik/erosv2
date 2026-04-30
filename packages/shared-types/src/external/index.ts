import { z } from 'zod'

// === qBittorrent ===
export const QBittorrentTorrentSchema = z.object({
  hash: z.string(),
  name: z.string(),
  size: z.number(),
  progress: z.number(),
  dlspeed: z.number(),
  upspeed: z.number(),
  eta: z.number(),
  state: z.string(),
  save_path: z.string(),
  num_seeds: z.number(),
  num_leechs: z.number(),
  added_on: z.number(),
  completion_on: z.number(),
})
export type QBittorrentTorrent = z.infer<typeof QBittorrentTorrentSchema>

export const QBittorrentAddResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
})

// === Prowlarr ===
export const ProwlarrSearchResultSchema = z.object({
  guid: z.string(),
  title: z.string(),
  size: z.number(),
  infoHash: z.string(),
  magnetUrl: z.string().nullable(),
  seeders: z.number(),
  leechers: z.number(),
  indexer: z.string(),
  indexerId: z.number(),
  publishDate: z.string(),
  downloadUrl: z.string().nullable(),
})
export type ProwlarrSearchResult = z.infer<typeof ProwlarrSearchResultSchema>

export const ProwlarrIndexerSchema = z.object({
  id: z.number(),
  name: z.string(),
  enable: z.boolean(),
  status: z.string(),
  protocol: z.string(),
})
export type ProwlarrIndexer = z.infer<typeof ProwlarrIndexerSchema>

// === TPDB ===
export const TPDBSceneSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  date: z.string().nullable(),
  image: z.string().nullable(),
  poster: z.string().nullable().optional(),
  performers: z.array(z.object({ id: z.string(), name: z.string(), image: z.string().nullable() })).optional(),
  site: z.object({ id: z.string(), name: z.string() }).optional(),
  duration: z.number().nullable(),
})
export type TPDBScene = z.infer<typeof TPDBSceneSchema>

export const TPDBPerformerSchema = z.object({
  id: z.string(),
  _id: z.number().optional(),
  slug: z.string().optional(),
  name: z.string(),
  full_name: z.string().optional(),
  disambiguation: z.string().nullable().optional(),
  bio: z.string().nullable(),
  image: z.string().nullable(),
  thumbnail: z.string().nullable(),
  face: z.string().nullable(),
  extras: z.object({
    gender: z.string().nullable().optional(),
    birthday: z.string().nullable().optional(),
    nationality: z.string().nullable().optional(),
    ethnicity: z.string().nullable().optional(),
    hair_colour: z.string().nullable().optional(),
    eye_colour: z.string().nullable().optional(),
    height: z.number().nullable().optional(),
    weight: z.number().nullable().optional(),
    measurements: z.string().nullable().optional(),
    cupsize: z.string().nullable().optional(),
    tattoos: z.string().nullable().optional(),
    piercings: z.string().nullable().optional(),
    career_start_year: z.number().nullable().optional(),
    career_end_year: z.number().nullable().optional(),
    fake_boobs: z.boolean().nullable().optional(),
  }).optional(),
  aliases: z.array(z.string()).optional(),
  posters: z.array(z.object({
    id: z.number(),
    url: z.string(),
    size: z.number().optional(),
    order: z.number().optional(),
  })).optional(),
  rating: z.number().optional(),
})
export type TPDBPerformer = z.infer<typeof TPDBPerformerSchema>

export const TPDBSiteSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string().nullable(),
  logo: z.string().nullable(),
})
export type TPDBSite = z.infer<typeof TPDBSiteSchema>

// === StashDB (GraphQL) ===
export const StashDBSceneSchema = z.object({
  id: z.string(),
  title: z.string().nullable(),
  details: z.string().nullable(),
  date: z.string().nullable(),
  images: z.array(z.object({ url: z.string() })).optional(),
  performers: z.array(z.object({ performer: z.object({ id: z.string(), name: z.string(), image_path: z.string().nullable() }) })).optional(),
  studio: z.object({ id: z.string(), name: z.string(), image_path: z.string().nullable() }).nullable(),
  duration: z.number().nullable(),
})
export type StashDBScene = z.infer<typeof StashDBSceneSchema>

export const StashDBPerformerSchema = z.object({
  id: z.string(),
  name: z.string(),
  disambiguation: z.string().nullable(),
  image_path: z.string().nullable(),
  birth_date: z.string().nullable(),
  country: z.string().nullable(),
})
export type StashDBPerformer = z.infer<typeof StashDBPerformerSchema>

export const StashDBStudioSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string().nullable(),
  image_path: z.string().nullable(),
})
export type StashDBStudio = z.infer<typeof StashDBStudioSchema>

// === FlareSolverr ===
export const FlareSolverrResponseSchema = z.object({
  status: z.string(),
  message: z.string(),
  solution: z.object({
    url: z.string(),
    status: z.number(),
    cookies: z.number(),
    userAgent: z.string(),
    headers: z.record(z.string()),
    response: z.string(),
  }).optional(),
})
export type FlareSolverrResponse = z.infer<typeof FlareSolverrResponseSchema>

// === Unified Search Results (multi-provider) ===
export const UnifiedPerformerSchema = z.object({
  // Normalized display fields
  name: z.string(),
  image: z.string().nullable(),
  bio: z.string().nullable(),
  birthDate: z.string().nullable(),
  nationality: z.string().nullable(),
  ethnicity: z.string().nullable(),
  gender: z.string().nullable(),
  height: z.number().nullable().optional(),
  weight: z.number().nullable().optional(),
  measurements: z.string().nullable().optional(),
  hairColor: z.string().nullable().optional(),
  eyeColor: z.string().nullable().optional(),
  aliases: z.array(z.string()).nullable().optional(),
  // Provider tracking
  provider: z.enum(['tpdb', 'stashdb']),
  externalIds: z.object({
    tpdb: z.string().optional(),
    stashdb: z.string().optional(),
  }),
  // Keep raw provider data for the subscribe dialog
  rawData: z.unknown(),
})
export type UnifiedPerformer = z.infer<typeof UnifiedPerformerSchema>

export const UnifiedStudioSchema = z.object({
  name: z.string(),
  image: z.string().nullable().optional(),
  url: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  provider: z.enum(['tpdb', 'stashdb']),
  externalIds: z.object({
    tpdb: z.string().optional(),
    stashdb: z.string().optional(),
  }),
  rawData: z.unknown(),
})
export type UnifiedStudio = z.infer<typeof UnifiedStudioSchema>

// === Service Connection ===
export const ServiceType = {
  TorrentClient: 'torrent_client',
  Indexer: 'indexer',
  MetadataProvider: 'metadata_provider',
} as const
export type ServiceTypeValue = (typeof ServiceType)[keyof typeof ServiceType]

export const ServiceConnectionSchema = z.object({
  id: z.number(),
  name: z.string(),
  type: z.string(),
  provider: z.string(),
  url: z.string(),
  apiKey: z.string().nullable(),
  username: z.string().nullable(),
  password: z.string().nullable(),
  isActive: z.boolean(),
  config: z.record(z.unknown()).nullable(),
  lastTestedAt: z.number().nullable(),
  lastStatus: z.string().nullable(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type ServiceConnection = z.infer<typeof ServiceConnectionSchema>

export const CreateServiceConnectionSchema = z.object({
  name: z.string().min(1),
  type: z.string(),
  provider: z.string(),
  url: z.string().url(),
  apiKey: z.string().optional(),
  username: z.string().optional(),
  password: z.string().optional(),
  config: z.record(z.unknown()).optional(),
})
export type CreateServiceConnection = z.infer<typeof CreateServiceConnectionSchema>

export const UpdateServiceConnectionSchema = z.object({
  name: z.string().min(1).optional(),
  url: z.string().url().optional(),
  apiKey: z.string().optional(),
  username: z.string().optional(),
  password: z.string().optional(),
  isActive: z.boolean().optional(),
  config: z.record(z.unknown()).optional(),
})
export type UpdateServiceConnection = z.infer<typeof UpdateServiceConnectionSchema>

export const TestConnectionResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  version: z.string().optional(),
})
export type TestConnectionResponse = z.infer<typeof TestConnectionResponseSchema>