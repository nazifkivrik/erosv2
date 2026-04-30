import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { ApiResponse } from '@repo/shared-types'
import type { ServiceConnection, CreateServiceConnection, UpdateServiceConnection } from '@repo/shared-types'
import type { QualityProfile, CreateQualityProfile, UpdateQualityProfile } from '@repo/shared-types'

// === Settings ===

export interface SystemSettings {
  appName: string
  dataPath: string
  tempPath: string
  logLevel: string
  // Matching settings
  torrentGroupMinMembers: number
  prowlarrSearchLimit: number
  matchingMethod: string
  llmProvider: string
  llmLocalModel: string
  llmEndpoint: string
  llmApiKey: string
  textSimilarityThreshold: number
  embeddingSimilarityThreshold: number
  embeddingModel: string
  // Job schedules
  subscriptionSearchCron: string
  torrentMonitorCron: string
  metadataRefreshCron: string
  cleanupCron: string
  // Download paths
  downloadPath: string
  scenesPath: string
  incompletePath: string
  downloadPaths: string
  // File management
  autoManageTorrents: boolean
  cleanupDays: number
  metadataRename: boolean
}

export function useSettings() {
  return useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get<ApiResponse<SystemSettings>>('/api/settings'),
  })
}

export function useUpdateSettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<SystemSettings>) =>
      api.put<ApiResponse<SystemSettings>>('/api/settings', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] })
    },
  })
}

// === Service Connections ===

export function useServiceConnections({ type }: { type?: string } = {}) {
  const params = type ? `?type=${type}` : ''
  return useQuery({
    queryKey: ['service-connections', { type }],
    queryFn: () => api.get<ApiResponse<ServiceConnection[]>>(`/api/service-connections${params}`),
  })
}

export function useServiceConnection(id: number) {
  return useQuery({
    queryKey: ['service-connections', id],
    queryFn: () => api.get<ApiResponse<ServiceConnection>>(`/api/service-connections/${id}`),
    enabled: !!id,
  })
}

export function useCreateServiceConnection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateServiceConnection) =>
      api.post<ApiResponse<ServiceConnection>>('/api/service-connections', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-connections'] })
    },
  })
}

export function useUpdateServiceConnection(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateServiceConnection) =>
      api.put<ApiResponse<ServiceConnection>>(`/api/service-connections/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-connections', id] })
      queryClient.invalidateQueries({ queryKey: ['service-connections'] })
    },
  })
}

export function useDeleteServiceConnection(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      api.delete<ApiResponse<void>>(`/api/service-connections/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-connections'] })
    },
  })
}

export function useTestServiceConnection() {
  return useMutation({
    mutationFn: ({ url, apiKey, username, password }: {
      url: string
      apiKey?: string
      username?: string
      password?: string
    }) =>
      api.post<ApiResponse<{ success: boolean; message: string; version?: string }>>('/api/service-connections/test', { url, apiKey, username, password }),
  })
}

// === Quality Profiles ===

export function useQualityProfiles() {
  return useQuery({
    queryKey: ['quality-profiles'],
    queryFn: () => api.get<ApiResponse<QualityProfile[]>>('/api/quality-profiles'),
  })
}

export function useQualityProfile(id: number) {
  return useQuery({
    queryKey: ['quality-profiles', id],
    queryFn: () => api.get<ApiResponse<QualityProfile>>(`/api/quality-profiles/${id}`),
    enabled: !!id,
  })
}

export function useCreateQualityProfile() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateQualityProfile) =>
      api.post<ApiResponse<QualityProfile>>('/api/quality-profiles', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quality-profiles'] })
    },
  })
}

export function useUpdateQualityProfile(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateQualityProfile) =>
      api.put<ApiResponse<QualityProfile>>(`/api/quality-profiles/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quality-profiles', id] })
      queryClient.invalidateQueries({ queryKey: ['quality-profiles'] })
    },
  })
}

export function useDeleteQualityProfile(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      api.delete<ApiResponse<void>>(`/api/quality-profiles/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quality-profiles'] })
    },
  })
}
