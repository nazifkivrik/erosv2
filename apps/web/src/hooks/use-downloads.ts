import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { PaginatedResponse, ApiResponse } from '@repo/shared-types'
import type { DownloadQueueItem } from '@repo/shared-types'

export function useDownloads({ page = 1, limit = 50, status }: {
  page?: number
  limit?: number
  status?: string
} = {}) {
  const params = new URLSearchParams()
  params.set('page', String(page))
  params.set('limit', String(limit))
  if (status) params.set('status', status)

  return useQuery({
    queryKey: ['downloads', { page, limit, status }],
    queryFn: () => api.get<PaginatedResponse<DownloadQueueItem>>(`/api/downloads?${params}`),
    refetchInterval: (query) => {
      // Auto-refresh every 2 seconds if there are active downloads
      const data = query.state.data?.data
      if (data?.some(d => d.status === 'downloading' || d.status === 'queued' || d.status === 'pending')) {
        return 2000
      }
      return false
    },
  })
}

export function useDownload(id: number) {
  return useQuery({
    queryKey: ['downloads', id],
    queryFn: () => api.get<ApiResponse<DownloadQueueItem>>(`/api/downloads/${id}`),
    enabled: !!id,
  })
}

export function usePauseDownload(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      api.post<ApiResponse<DownloadQueueItem>>(`/api/downloads/${id}/pause`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['downloads', id] })
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    },
  })
}

export function useResumeDownload(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      api.post<ApiResponse<DownloadQueueItem>>(`/api/downloads/${id}/resume`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['downloads', id] })
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    },
  })
}

export function useRetryDownload(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      api.post<ApiResponse<DownloadQueueItem>>(`/api/downloads/${id}/retry`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['downloads', id] })
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    },
  })
}

export function useRemoveDownload(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      api.delete<ApiResponse<void>>(`/api/downloads/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    },
  })
}

export function useAddDownload() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ magnetUri, torrentName }: { magnetUri: string; torrentName: string }) =>
      api.post<ApiResponse<DownloadQueueItem>>('/api/downloads', { magnetUri, torrentName }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    },
  })
}

export function useBulkDownloadAction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ action, ids }: { action: 'pause' | 'resume' | 'remove'; ids: number[] }) =>
      api.post<ApiResponse<void>>('/api/downloads/bulk', { action, ids }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    },
  })
}
