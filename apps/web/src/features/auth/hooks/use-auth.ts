import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { LoginRequest, LoginResponse } from '@repo/shared-types'

export function useLogin(options?: {
  onSuccess?: () => void
  onError?: (error: Error) => void
}) {
  return useMutation({
    mutationFn: async (credentials: LoginRequest): Promise<LoginResponse> => {
      return api.post<LoginResponse>('/api/auth/login', credentials)
    },
    onSuccess: options?.onSuccess,
    onError: options?.onError,
  })
}

export function useLogout(options?: {
  onSuccess?: () => void
  onError?: (error: Error) => void
}) {
  return useMutation({
    mutationFn: async (): Promise<void> => {
      return api.post<void>('/api/auth/logout')
    },
    onSuccess: options?.onSuccess,
    onError: options?.onError,
  })
}

export function useVerify() {
  return useQuery({
    queryKey: ['auth', 'verify'],
    queryFn: async (): Promise<{ user?: { id: number; username: string; role: string } }> => {
      return api.get('/api/auth/verify')
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  })
}
