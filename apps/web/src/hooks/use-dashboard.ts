import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { ApiResponse } from '@repo/shared-types'

export interface DashboardStats {
  totalScenes: number
  activeSubscriptions: number
  activeDownloads: number
  systemStatus: 'healthy' | 'degraded' | 'unhealthy'
}

export interface ActiveDownload {
  id: number
  torrentName: string
  progress: number
  downloadSpeed: number
  eta: number
  status: string
}

export interface RecentActivity {
  id: number
  type: 'scene_added' | 'download_completed' | 'subscription_search' | 'metadata_enriched'
  message: string
  createdAt: number
}

export function useDashboardStats() {
  return useQuery({
    queryKey: ['dashboard', 'stats'],
    queryFn: () => api.get<ApiResponse<DashboardStats>>('/api/dashboard/stats'),
  })
}

export function useActiveDownloads({ limit = 10 }: { limit?: number } = {}) {
  return useQuery({
    queryKey: ['dashboard', 'active-downloads', { limit }],
    queryFn: () => api.get<ApiResponse<ActiveDownload[]>>(`/api/dashboard/active-downloads?limit=${limit}`),
    refetchInterval: 2000, // Auto-refresh every 2 seconds
  })
}

export function useRecentActivity({ limit = 20 }: { limit?: number } = {}) {
  return useQuery({
    queryKey: ['dashboard', 'recent-activity', { limit }],
    queryFn: () => api.get<ApiResponse<RecentActivity[]>>(`/api/dashboard/recent-activity?limit=${limit}`),
  })
}
