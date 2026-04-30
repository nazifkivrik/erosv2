import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { ApiResponse } from '@repo/shared-types'
import type { TorrentBlacklistItem } from '@repo/shared-types'

export function useBlacklist(subscriptionId: number) {
  return useQuery({
    queryKey: ['torrent-blacklist', subscriptionId],
    queryFn: () => api.get<ApiResponse<TorrentBlacklistItem[]>>(`/api/torrent-blacklist?subscriptionId=${subscriptionId}`),
    enabled: !!subscriptionId,
  })
}

export function useRemoveFromBlacklist() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) =>
      api.delete<ApiResponse<void>>(`/api/torrent-blacklist/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['torrent-blacklist'] })
    },
  })
}

export function useCheckBlacklist() {
  return useMutation({
    mutationFn: (infoHash: string) =>
      api.get<ApiResponse<{ isBlacklisted: boolean }>>(`/api/torrent-blacklist/check?infoHash=${infoHash}`),
  })
}
