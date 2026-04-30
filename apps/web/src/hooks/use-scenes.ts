import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { PaginatedResponse, ApiResponse } from '@repo/shared-types'
import type { Scene, CreateScene } from '@repo/shared-types'

export function useScenes({ page = 1, limit = 20, performerId, studioId }: {
  page?: number
  limit?: number
  performerId?: number
  studioId?: number
} = {}) {
  const params = new URLSearchParams()
  params.set('page', String(page))
  params.set('limit', String(limit))
  if (performerId) params.set('performerId', String(performerId))
  if (studioId) params.set('studioId', String(studioId))

  return useQuery({
    queryKey: ['scenes', { page, limit, performerId, studioId }],
    queryFn: () => api.get<PaginatedResponse<Scene>>(`/api/scenes?${params}`),
  })
}

export function useScene(id: number) {
  return useQuery({
    queryKey: ['scenes', id],
    queryFn: () => api.get<ApiResponse<Scene>>(`/api/scenes/${id}`),
    enabled: !!id,
  })
}

export function useCreateScene() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateScene) =>
      api.post<ApiResponse<Scene>>('/api/scenes', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scenes'] })
    },
  })
}

export function useUpdateScene(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<CreateScene>) =>
      api.put<ApiResponse<Scene>>(`/api/scenes/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scenes', id] })
      queryClient.invalidateQueries({ queryKey: ['scenes'] })
    },
  })
}

export function useDeleteScene(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => api.delete<ApiResponse<void>>(`/api/scenes/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scenes'] })
    },
  })
}
