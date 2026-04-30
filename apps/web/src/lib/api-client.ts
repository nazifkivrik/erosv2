import type { ApiResponse } from '@repo/shared-types'

// Server-side: direct to backend. Client-side: relative URL through Next.js rewrite proxy.
const isServer = typeof window === 'undefined'
const API_BASE = isServer ? (process.env.API_URL || 'http://localhost:3001') : ''

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export async function apiClient<T>(url: string, options: RequestInit = {}): Promise<T> {
  const fullUrl = url.startsWith('/api/') ? `${API_BASE}${url}` : url

  // Only set Content-Type for requests that actually have a body
  const hasBody = options.body !== undefined
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  }
  if (hasBody) {
    headers['Content-Type'] = 'application/json'
  }

  const response = await fetch(fullUrl, {
    ...options,
    headers,
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }))
    throw new ApiError(response.status, error.error || 'Request failed')
  }

  return response.json()
}

export const api = {
  get: <T>(url: string) => apiClient<T>(url),
  post: <T>(url: string, body?: unknown) =>
    apiClient<T>(url, {
      method: 'POST',
      ...(body !== undefined && body !== null ? { body: JSON.stringify(body) } : {}),
    }),
  put: <T>(url: string, body?: unknown) =>
    apiClient<T>(url, {
      method: 'PUT',
      ...(body !== undefined && body !== null ? { body: JSON.stringify(body) } : {}),
    }),
  delete: <T>(url: string) => apiClient<T>(url, { method: 'DELETE' }),
}