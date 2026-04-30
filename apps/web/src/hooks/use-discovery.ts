import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { ApiResponse } from '@repo/shared-types'
import type { ProwlarrSearchResult, UnifiedPerformer, UnifiedStudio } from '@repo/shared-types'

export function useDiscovery() {
  return useMutation<ApiResponse<ProwlarrSearchResult[]>, Error, string>({
    mutationFn: (query: string) =>
      api.post<ApiResponse<ProwlarrSearchResult[]>>('/api/discovery/search', { query }),
  })
}

export function useAddToDownloadQueue() {
  const queryClient = useQueryClient()

  return useMutation<ApiResponse<void>, Error, {
    infoHash: string
    torrentName: string
    magnetUri?: string
    downloadUrl?: string
  }>({
    mutationFn: ({ infoHash, torrentName, magnetUri, downloadUrl }) =>
      api.post<ApiResponse<void>>('/api/discovery/add-download', { infoHash, torrentName, magnetUri, downloadUrl }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    },
  })
}

export function useAutoRelate() {
  const queryClient = useQueryClient()

  return useMutation<ApiResponse<void>, Error, {
    sceneId: number
    performerId?: number
    studioId?: number
  }>({
    mutationFn: ({ sceneId, performerId, studioId }) =>
      api.post<ApiResponse<void>>('/api/discovery/auto-relate', { sceneId, performerId, studioId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scenes'] })
    },
  })
}

export function useSearchPerformers({ query, provider = 'all', enabled = true }: {
  query: string
  provider?: 'tpdb' | 'stashdb' | 'all'
  enabled?: boolean
}) {
  return useQuery({
    queryKey: ['discovery', 'performers', { query, provider }],
    queryFn: () => api.get<ApiResponse<UnifiedPerformer[]>>(`/api/discovery/performers?query=${encodeURIComponent(query)}&provider=${provider}`),
    enabled: enabled && query.length >= 2,
  })
}

export function useSearchStudios({ query, provider = 'all', enabled = true }: {
  query: string
  provider?: 'tpdb' | 'stashdb' | 'all'
  enabled?: boolean
}) {
  return useQuery({
    queryKey: ['discovery', 'studios', { query, provider }],
    queryFn: () => api.get<ApiResponse<UnifiedStudio[]>>(`/api/discovery/studios?query=${encodeURIComponent(query)}&provider=${provider}`),
    enabled: enabled && query.length >= 2,
  })
}
