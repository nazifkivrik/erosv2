import { z } from 'zod'
import { PaginatedResponseSchema } from '../common'

const numericOrNull = z.preprocess(
  (v) => (v == null ? null : typeof v === 'string' ? Number.parseInt(String(v), 10) : v),
  z.number().nullable()
)
const numericOrOptional = z.preprocess(
  (v) => (v == null ? undefined : typeof v === 'string' ? Number.parseInt(String(v), 10) : v),
  z.number().optional()
)

// === User ===
export const UserSchema = z.object({
  id: z.number(),
  username: z.string(),
  email: z.string().nullable(),
  role: z.string(),
  isActive: z.boolean(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type User = z.infer<typeof UserSchema>

export const CreateUserSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(8),
  email: z.string().email().optional(),
  role: z.string().default('user'),
})
export type CreateUser = z.infer<typeof CreateUserSchema>

export const UpdateUserSchema = z.object({
  email: z.string().email().optional(),
  role: z.string().optional(),
  isActive: z.boolean().optional(),
})
export type UpdateUser = z.infer<typeof UpdateUserSchema>

export const UserListResponseSchema = PaginatedResponseSchema.extend({
  data: z.array(UserSchema),
})

// === Performer ===
export const PerformerSchema = z.object({
  id: z.number(),
  name: z.string(),
  slug: z.string(),
  aliases: z.array(z.string()).nullable(),
  bio: z.string().nullable(),
  imageUrl: z.string().nullable(),
  birthDate: z.string().nullable(),
  nationality: z.string().nullable(),
  ethnicity: z.string().nullable(),
  gender: z.string().nullable(),
  height: numericOrNull,
  weight: numericOrNull,
  measurements: z.string().nullable(),
  hairColor: z.string().nullable(),
  eyeColor: z.string().nullable(),
  externalIds: z.object({ tpdb: z.string().optional(), stashdb: z.string().optional() }).nullable(),
  isActive: z.boolean(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type Performer = z.infer<typeof PerformerSchema>

export const CreatePerformerSchema = z.object({
  name: z.string().min(1),
  aliases: z.array(z.string()).optional(),
  bio: z.string().optional(),
  imageUrl: z.string().url().optional(),
  birthDate: z.string().optional(),
  nationality: z.string().optional(),
  ethnicity: z.string().optional(),
  gender: z.string().optional(),
  height: numericOrOptional,
  weight: numericOrOptional,
  measurements: z.string().optional(),
  hairColor: z.string().optional(),
  eyeColor: z.string().optional(),
  externalIds: z.object({ tpdb: z.string().optional(), stashdb: z.string().optional() }).optional(),
})
export type CreatePerformer = z.infer<typeof CreatePerformerSchema>

export const UpdatePerformerSchema = z.object({
  name: z.string().min(1).optional(),
  aliases: z.array(z.string()).optional(),
  bio: z.string().optional(),
  imageUrl: z.string().url().optional(),
  birthDate: z.string().optional(),
  nationality: z.string().optional(),
  ethnicity: z.string().optional(),
  gender: z.string().optional(),
  height: numericOrOptional,
  weight: numericOrOptional,
  measurements: z.string().optional(),
  hairColor: z.string().optional(),
  eyeColor: z.string().optional(),
  externalIds: z.object({ tpdb: z.string().optional(), stashdb: z.string().optional() }).optional(),
  isActive: z.boolean().optional(),
})
export type UpdatePerformer = z.infer<typeof UpdatePerformerSchema>

export const PerformerListResponseSchema = PaginatedResponseSchema.extend({
  data: z.array(PerformerSchema),
})

// === Studio ===
export const StudioSchema = z.object({
  id: z.number(),
  name: z.string(),
  slug: z.string(),
  aliases: z.array(z.string()).nullable(),
  description: z.string().nullable(),
  logoUrl: z.string().nullable(),
  websiteUrl: z.string().nullable(),
  externalIds: z.object({ tpdb: z.string().optional(), stashdb: z.string().optional() }).nullable(),
  isActive: z.boolean(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
export type Studio = z.infer<typeof StudioSchema>

export const CreateStudioSchema = z.object({
  name: z.string().min(1),
  aliases: z.array(z.string()).optional(),
  description: z.string().optional(),
  logoUrl: z.string().url().optional(),
  websiteUrl: z.string().url().optional(),
  externalIds: z.object({ tpdb: z.string().optional(), stashdb: z.string().optional() }).optional(),
})
export type CreateStudio = z.infer<typeof CreateStudioSchema>

export const UpdateStudioSchema = z.object({
  name: z.string().min(1).optional(),
  aliases: z.array(z.string()).optional(),
  description: z.string().optional(),
  logoUrl: z.string().url().optional(),
  websiteUrl: z.string().url().optional(),
  externalIds: z.object({ tpdb: z.string().optional(), stashdb: z.string().optional() }).optional(),
  isActive: z.boolean().optional(),
})
export type UpdateStudio = z.infer<typeof UpdateStudioSchema>

export const StudioListResponseSchema = PaginatedResponseSchema.extend({
  data: z.array(StudioSchema),
})
