import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { ApiResponse } from '@repo/shared-types'

export interface JobStatus {
  id: string
  name: string
  status: 'idle' | 'running' | 'scheduled'
  lastRunAt: number | null
  nextRunAt: number | null
  progress: number
  message: string | null
}

export interface JobLog {
  id: number
  jobId: string
  level: 'info' | 'warn' | 'error'
  message: string
  createdAt: number
}

export function useJobs() {
  return useQuery({
    queryKey: ['jobs'],
    queryFn: () => api.get<ApiResponse<JobStatus[]>>('/api/jobs'),
  })
}

export function useJobStatus(jobId: string) {
  return useQuery({
    queryKey: ['jobs', jobId],
    queryFn: () => api.get<ApiResponse<JobStatus>>(`/api/jobs/${jobId}`),
    enabled: !!jobId,
    // Refetch more frequently when running
    refetchInterval: (query) => {
      const data = query.state.data?.data
      if (data?.status === 'running') {
        return 1000 // SSE would be better here
      }
      return 5000
    },
  })
}

export function useTriggerJob(jobId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      api.post<ApiResponse<void>>(`/api/jobs/${jobId}/trigger`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
    },
  })
}

export function useJobLogs(jobId: string, { limit = 100 }: { limit?: number } = {}) {
  return useQuery({
    queryKey: ['job-logs', jobId, { limit }],
    queryFn: () => api.get<ApiResponse<JobLog[]>>(`/api/jobs/${jobId}/logs?limit=${limit}`),
    enabled: !!jobId,
  })
}
