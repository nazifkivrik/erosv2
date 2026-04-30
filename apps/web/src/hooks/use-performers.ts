import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { PaginatedResponse, ApiResponse } from '@repo/shared-types'
import type { Performer, CreatePerformer, UpdatePerformer } from '@repo/shared-types'

export function usePerformers({ page = 1, limit = 20, search = '' }: {
  page?: number
  limit?: number
  search?: string
} = {}) {
  const params = new URLSearchParams()
  params.set('page', String(page))
  params.set('limit', String(limit))
  if (search) params.set('search', search)

  return useQuery({
    queryKey: ['performers', { page, limit, search }],
    queryFn: () => api.get<PaginatedResponse<Performer>>(`/api/performers?${params}`),
  })
}

export function usePerformer(id: number) {
  return useQuery({
    queryKey: ['performers', id],
    queryFn: () => api.get<ApiResponse<Performer>>(`/api/performers/${id}`),
    enabled: !!id,
  })
}

export function useCreatePerformer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreatePerformer) =>
      api.post<ApiResponse<Performer>>('/api/performers', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performers'] })
    },
  })
}

export function useUpdatePerformer(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdatePerformer) =>
      api.put<ApiResponse<Performer>>(`/api/performers/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performers', id] })
      queryClient.invalidateQueries({ queryKey: ['performers'] })
    },
  })
}

export function useDeletePerformer(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => api.delete<ApiResponse<void>>(`/api/performers/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performers'] })
    },
  })
}
