import { z } from 'zod'

// Login
export const LoginRequestSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
})
export type LoginRequest = z.infer<typeof LoginRequestSchema>

export const LoginResponseSchema = z.object({
  success: z.boolean(),
  user: z.object({
    id: z.number(),
    username: z.string(),
    role: z.string(),
  }),
})
export type LoginResponse = z.infer<typeof LoginResponseSchema>

// Setup (first-time initialization)
export const SetupRequestSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  email: z.string().email().optional().or(z.literal('')),
})
export type SetupRequest = z.infer<typeof SetupRequestSchema>

export const SetupResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
})
export type SetupResponse = z.infer<typeof SetupResponseSchema>

// Setup status check
export const SetupStatusSchema = z.object({
  isSetupComplete: z.boolean(),
})
export type SetupStatus = z.infer<typeof SetupStatusSchema>

// Session user (attached to request)
export const SessionUserSchema = z.object({
  id: z.number(),
  username: z.string(),
  role: z.string(),
  isActive: z.boolean(),
})
export type SessionUser = z.infer<typeof SessionUserSchema>

// Change password
export const ChangePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
})
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>
