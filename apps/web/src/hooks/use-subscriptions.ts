import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { PaginatedResponse, ApiResponse } from '@repo/shared-types'
import type { Subscription, CreateSubscription, UpdateSubscription } from '@repo/shared-types'
import type { TorrentGroup, Scene, TorrentBlacklistItem } from '@repo/shared-types'

export function useSubscriptions({ page = 1, limit = 20, status }: {
  page?: number
  limit?: number
  status?: 'active' | 'paused'
} = {}) {
  const params = new URLSearchParams()
  params.set('page', String(page))
  params.set('limit', String(limit))
  if (status) params.set('status', status)

  return useQuery({
    queryKey: ['subscriptions', { page, limit, status }],
    queryFn: () => api.get<PaginatedResponse<Subscription>>(`/api/subscriptions?${params}`),
  })
}

export function useSubscription(id: number) {
  return useQuery({
    queryKey: ['subscriptions', id],
    queryFn: () => api.get<ApiResponse<Subscription>>(`/api/subscriptions/${id}`),
    enabled: !!id,
  })
}

export function useCreateSubscription() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateSubscription) =>
      api.post<ApiResponse<Subscription>>('/api/subscriptions', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
    },
  })
}

export function useUpdateSubscription(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateSubscription) =>
      api.put<ApiResponse<Subscription>>(`/api/subscriptions/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscriptions', id] })
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
    },
  })
}

export function useDeleteSubscription(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => api.delete<ApiResponse<void>>(`/api/subscriptions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
    },
  })
}

export function usePauseSubscription(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      api.post<ApiResponse<Subscription>>(`/api/subscriptions/${id}/pause`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscriptions', id] })
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
    },
  })
}

export function useResumeSubscription(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      api.post<ApiResponse<Subscription>>(`/api/subscriptions/${id}/resume`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscriptions', id] })
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
    },
  })
}

type SceneWithRelations = Scene & {
  performers: { id: number; name: string; imageUrl: string | null }[]
  studios: { id: number; name: string; logoUrl: string | null }[]
}

export function useSubscriptionTorrentGroups(id: number) {
  return useQuery({
    queryKey: ['subscriptions', id, 'torrent-groups'],
    queryFn: () => api.get<ApiResponse<TorrentGroup[]>>(`/api/subscriptions/${id}/torrent-groups`),
    enabled: !!id,
  })
}

export function useSubscriptionScenes(id: number) {
  return useQuery({
    queryKey: ['subscriptions', id, 'scenes'],
    queryFn: () => api.get<ApiResponse<SceneWithRelations[]>>(`/api/subscriptions/${id}/scenes`),
    enabled: !!id,
  })
}

export function useSubscriptionBlacklist(id: number) {
  return useQuery({
    queryKey: ['subscriptions', id, 'blacklist'],
    queryFn: () => api.get<ApiResponse<TorrentBlacklistItem[]>>(`/api/subscriptions/${id}/blacklist`),
    enabled: !!id,
  })
}
