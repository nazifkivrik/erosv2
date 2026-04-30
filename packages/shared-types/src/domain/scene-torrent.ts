import { z } from 'zod'
import { PaginatedResponseSchema } from '../common'

// === Scene Status ===
export const SceneStatus = {
  Discovered: 'discovered',
  Enriched: 'enriched',
  Organized: 'organized',
} as const
export type SceneStatusValue = (typeof SceneStatus)[keyof typeof SceneStatus]

// === Scene ===
export const SceneSchema = z.object({
  id: z.number(),
  title: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  date: z.string().nullable(),
  coverUrl: z.string().nullable(),
  images: z.array(z.string()).nullable(),
  duration: z.number().nullable(),
  nfoPath: z.string().nullable(),
  folderPath: z.string().nullable(),
  status: z.string(),
  externalIds: z.object({ tpdb: z.string().optional(), stashdb: z.string().optional() }).nullable(),
  performers: z.array(z.object({ id: z.number(), name: z.string(), imageUrl: z.string().nullable() })).optional(),
  studios: z.array(z.object({ id: z.number(), name: z.string(), logoUrl: z.string().nullable() })).optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type Scene = z.infer<typeof SceneSchema>

export const CreateSceneSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  date: z.string().optional(),
})
export type CreateScene = z.infer<typeof CreateSceneSchema>

export const SceneListResponseSchema = PaginatedResponseSchema.extend({
  data: z.array(SceneSchema),
})

// === SceneFile ===
export const SceneFileSchema = z.object({
  id: z.number(),
  sceneId: z.number(),
  filePath: z.string(),
  fileName: z.string(),
  fileSize: z.number(),
  mimeType: z.string().nullable(),
  isPrimary: z.boolean(),
  createdAt: z.number(),
})
export type SceneFile = z.infer<typeof SceneFileSchema>

// === TorrentGroup ===
export const TorrentGroupStatus = {
  Pending: 'pending',
  Selected: 'selected',
  Downloading: 'downloading',
  Completed: 'completed',
  Failed: 'failed',
} as const
export type TorrentGroupStatusValue = (typeof TorrentGroupStatus)[keyof typeof TorrentGroupStatus]

export const TorrentGroupMemberSchema = z.object({
  id: z.number(),
  groupId: z.number(),
  title: z.string(),
  infoHash: z.string(),
  magnetUri: z.string().nullable(),
  size: z.number(),
  seeders: z.number(),
  leechers: z.number(),
  indexer: z.string(),
  publishDate: z.string().nullable(),
  downloadUrl: z.string().nullable(),
  createdAt: z.number(),
})
export type TorrentGroupMember = z.infer<typeof TorrentGroupMemberSchema>

export const TorrentGroupSchema = z.object({
  id: z.number(),
  normalizedTitle: z.string(),
  originalTitle: z.string(),
  sceneId: z.number().nullable(),
  subscriptionId: z.number().nullable(),
  bestTorrentHash: z.string().nullable(),
  memberCount: z.number(),
  sourceIndexers: z.array(z.string()),
  status: z.string(),
  quality: z.string().nullable(),
  source: z.string().nullable(),
  size: z.number().nullable(),
  seeders: z.number().nullable(),
  members: z.array(TorrentGroupMemberSchema).optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type TorrentGroup = z.infer<typeof TorrentGroupSchema>

export const TorrentGroupListResponseSchema = PaginatedResponseSchema.extend({
  data: z.array(TorrentGroupSchema),
})

// === TorrentBlacklist ===
export const TorrentBlacklistItemSchema = z.object({
  id: z.number(),
  infoHash: z.string(),
  torrentName: z.string(),
  subscriptionId: z.number().nullable(),
  reason: z.string().nullable(),
  createdAt: z.number(),
})
export type TorrentBlacklistItem = z.infer<typeof TorrentBlacklistItemSchema>