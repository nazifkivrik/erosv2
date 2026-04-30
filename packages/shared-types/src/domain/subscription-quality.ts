import { z } from 'zod'
import { PaginatedResponseSchema } from '../common'

// === Quality & Source ===
export const Quality = { p2160: '2160p', p1080: '1080p', p720: '720p', p480: '480p', Any: 'any' } as const
export type QualityValue = (typeof Quality)[keyof typeof Quality]

export const Source = { BluRay: 'bluray', WebDL: 'webdl', WebRip: 'webrip', HDTV: 'hdtv', DVD: 'dvd', Any: 'any' } as const
export type SourceValue = (typeof Source)[keyof typeof Source]

// === Quality Preference ===
export const QualityPreferenceSchema = z.object({
  quality: z.string(),
  source: z.string(),
  minSeeders: z.number().min(0).default(1),
  maxSizeGB: z.number().positive().default(50),
  priority: z.number().int().positive(),
})
export type QualityPreference = z.infer<typeof QualityPreferenceSchema>

// === Quality Profile ===
export const QualityProfileSchema = z.object({
  id: z.number(),
  name: z.string(),
  userId: z.number(),
  isDefault: z.boolean(),
  preferences: z.array(QualityPreferenceSchema),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type QualityProfile = z.infer<typeof QualityProfileSchema>

export const CreateQualityProfileSchema = z.object({
  name: z.string().min(1),
  preferences: z.array(QualityPreferenceSchema).min(1),
})
export type CreateQualityProfile = z.infer<typeof CreateQualityProfileSchema>

export const UpdateQualityProfileSchema = z.object({
  name: z.string().min(1).optional(),
  preferences: z.array(QualityPreferenceSchema).min(1).optional(),
  isDefault: z.boolean().optional(),
})
export type UpdateQualityProfile = z.infer<typeof UpdateQualityProfileSchema>

export const QualityProfileListResponseSchema = PaginatedResponseSchema.extend({
  data: z.array(QualityProfileSchema),
})

// === Subscription ===
export const SubscriptionType = { Performer: 'performer', Studio: 'studio' } as const
export type SubscriptionTypeValue = (typeof SubscriptionType)[keyof typeof SubscriptionType]

export const SubscriptionStatus = { Active: 'active', Paused: 'paused' } as const
export type SubscriptionStatusValue = (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus]

export const SubscriptionSchema = z.object({
  id: z.number(),
  userId: z.number(),
  type: z.string(),
  performerId: z.number().nullable(),
  studioId: z.number().nullable(),
  qualityProfileId: z.number().nullable(),
  status: z.string(),
  lastSearchedAt: z.number().nullable(),
  performer: z.object({
    id: z.number(),
    name: z.string(),
    imageUrl: z.string().nullable(),
    bio: z.string().nullable(),
    birthDate: z.string().nullable(),
    nationality: z.string().nullable(),
    aliases: z.array(z.string()).nullable(),
  }).optional(),
  studio: z.object({
    id: z.number(),
    name: z.string(),
    logoUrl: z.string().nullable(),
    description: z.string().nullable(),
    websiteUrl: z.string().nullable(),
    aliases: z.array(z.string()).nullable(),
  }).optional(),
  qualityProfile: QualityProfileSchema.optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type Subscription = z.infer<typeof SubscriptionSchema>

export const CreateSubscriptionSchema = z.object({
  type: z.string(),
  performerId: z.number().optional(),
  studioId: z.number().optional(),
  qualityProfileId: z.number().optional(),
})
export type CreateSubscription = z.infer<typeof CreateSubscriptionSchema>

export const UpdateSubscriptionSchema = z.object({
  status: z.string().optional(),
  qualityProfileId: z.number().optional(),
})
export type UpdateSubscription = z.infer<typeof UpdateSubscriptionSchema>

export const SubscriptionListResponseSchema = PaginatedResponseSchema.extend({
  data: z.array(SubscriptionSchema),
})

// === Download Queue ===
export const DownloadStatus = {
  Pending: 'pending', Queued: 'queued', Downloading: 'downloading',
  Completed: 'completed', Organized: 'organized', Failed: 'failed',
  Paused: 'paused', Seeding: 'seeding',
} as const
export type DownloadStatusValue = (typeof DownloadStatus)[keyof typeof DownloadStatus]

export const DownloadQueueItemSchema = z.object({
  id: z.number(),
  torrentGroupId: z.number().nullable(),
  sceneId: z.number().nullable(),
  subscriptionId: z.number().nullable(),
  infoHash: z.string(),
  torrentName: z.string(),
  magnetUri: z.string().nullable(),
  savePath: z.string().nullable(),
  fileSize: z.number().nullable(),
  progress: z.number(),
  downloadSpeed: z.number(),
  uploadSpeed: z.number(),
  eta: z.number(),
  status: z.string(),
  errorMessage: z.string().nullable(),
  retryCount: z.number(),
  maxRetries: z.number(),
  addedAt: z.number(),
  startedAt: z.number().nullable(),
  completedAt: z.number().nullable(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type DownloadQueueItem = z.infer<typeof DownloadQueueItemSchema>

export const DownloadQueueListResponseSchema = PaginatedResponseSchema.extend({
  data: z.array(DownloadQueueItemSchema),
})