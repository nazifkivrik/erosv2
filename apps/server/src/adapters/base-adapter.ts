import type { ServiceConnection } from '@repo/shared-types'

export interface ServiceAdapter {
  readonly type: string
  readonly provider: string
  readonly connection: ServiceConnection

  /** Test if the service is reachable and credentials are valid */
  healthCheck(): Promise<{ success: boolean; message: string; responseTimeMs?: number }>
}

export abstract class BaseAdapter implements ServiceAdapter {
  abstract readonly type: string
  abstract readonly provider: string
  readonly connection: ServiceConnection

  constructor(connection: ServiceConnection) {
    this.connection = connection
  }

  protected get baseUrl(): string {
    return this.connection.url.replace(/\/$/, '')
  }

  protected async fetch(path: string, options?: RequestInit): Promise<Response> {
    const url = `${this.baseUrl}${path}`
    return fetch(url, {
      ...options,
      signal: options?.signal ?? AbortSignal.timeout(30000),
      headers: {
        ...this.getDefaultHeaders(),
        ...options?.headers,
      },
    })
  }

  protected async fetchWithRetry(
    path: string,
    options?: RequestInit & { retries?: number; baseDelay?: number },
  ): Promise<Response> {
    const { retries = 3, baseDelay = 2000, ...fetchOpts } = options ?? {}
    const timeoutMs = 300_000

    for (let attempt = 1; attempt <= retries; attempt++) {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), timeoutMs)

      try {
        const url = `${this.baseUrl}${path}`
        const response = await fetch(url, {
          ...fetchOpts,
          signal: controller.signal,
          headers: {
            ...this.getDefaultHeaders(),
            ...fetchOpts.headers,
          },
        })
        clearTimeout(timeout)

        if (response.status >= 500 || response.status === 429) {
          if (attempt < retries) {
            const delay = baseDelay * Math.pow(2, attempt - 1)
            await new Promise((r) => setTimeout(r, delay))
            continue
          }
        }

        return response
      } catch (error) {
        clearTimeout(timeout)
        const isLast = attempt === retries
        const isAbort = (error as Error).name === 'AbortError'

        if (isLast) {
          throw isAbort
            ? new Error(`Request timed out after ${timeoutMs / 1000}s (${retries} attempts)`)
            : error
        }

        const delay = baseDelay * Math.pow(2, attempt - 1)
        await new Promise((r) => setTimeout(r, delay))
      }
    }

    throw new Error('Unreachable')
  }

  protected getDefaultHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (this.connection.apiKey) {
      headers['Authorization'] = `Bearer ${this.connection.apiKey}`
    }
    return headers
  }

  abstract healthCheck(): Promise<{ success: boolean; message: string; responseTimeMs?: number }>

  protected async performHealthCheck(path: string): Promise<{ success: boolean; message: string; responseTimeMs: number }> {
    const start = Date.now()
    try {
      const response = await this.fetch(path)
      const responseTimeMs = Date.now() - start
      return {
        success: response.ok,
        message: response.ok ? 'OK' : `HTTP ${response.status}`,
        responseTimeMs,
      }
    } catch (error) {
      return {
        success: false,
        message: `Connection failed: ${(error as Error).message}`,
        responseTimeMs: Date.now() - start,
      }
    }
  }
}
