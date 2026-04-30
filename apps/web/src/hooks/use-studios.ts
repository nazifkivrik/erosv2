import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { PaginatedResponse, ApiResponse } from '@repo/shared-types'
import type { Studio, CreateStudio, UpdateStudio } from '@repo/shared-types'

export function useStudios({ page = 1, limit = 20, search = '' }: {
  page?: number
  limit?: number
  search?: string
} = {}) {
  const params = new URLSearchParams()
  params.set('page', String(page))
  params.set('limit', String(limit))
  if (search) params.set('search', search)

  return useQuery({
    queryKey: ['studios', { page, limit, search }],
    queryFn: () => api.get<PaginatedResponse<Studio>>(`/api/studios?${params}`),
  })
}

export function useStudio(id: number) {
  return useQuery({
    queryKey: ['studios', id],
    queryFn: () => api.get<ApiResponse<Studio>>(`/api/studios/${id}`),
    enabled: !!id,
  })
}

export function useCreateStudio() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateStudio) =>
      api.post<ApiResponse<Studio>>('/api/studios', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['studios'] })
    },
  })
}

export function useUpdateStudio(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateStudio) =>
      api.put<ApiResponse<Studio>>(`/api/studios/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['studios', id] })
      queryClient.invalidateQueries({ queryKey: ['studios'] })
    },
  })
}

export function useDeleteStudio(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => api.delete<ApiResponse<void>>(`/api/studios/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['studios'] })
    },
  })
}
