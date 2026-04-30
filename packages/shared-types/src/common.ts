import { z } from 'zod'

// Pagination
export const PaginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
})
export type Pagination = z.infer<typeof PaginationSchema>

// Paginated response wrapper (type, not Zod schema)
export type PaginatedResponse<T> = {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

// Paginated response Zod schema (base for list responses)
export const PaginatedResponseSchema = z.object({
  data: z.array(z.unknown()),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  totalPages: z.number(),
})

// API response wrapper (generic type)
export type ApiResponse<T = unknown> = {
  success: boolean
  data?: T
  error?: string
}

// Sort
export const SortSchema = z.object({
  field: z.string(),
  direction: z.enum(['asc', 'desc']).default('desc'),
})
export type Sort = z.infer<typeof SortSchema>

// ID param
export const IdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
})
export type IdParam = z.infer<typeof IdParamSchema>
