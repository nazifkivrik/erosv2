import { z } from 'zod'
import { BaseAdapter } from './base-adapter'
import { ProwlarrSearchResultSchema, ProwlarrIndexerSchema } from '@repo/shared-types'
import type { ProwlarrSearchResult, ProwlarrIndexer } from '@repo/shared-types'
import type { ServiceConnection } from '@repo/shared-types'

export class ProwlarrAdapter extends BaseAdapter {
  readonly type = 'indexer'
  readonly provider = 'prowlarr'

  constructor(connection: ServiceConnection) {
    super(connection)
  }

  protected override getDefaultHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'X-Api-Key': this.connection.apiKey ?? '',
    }
  }

  override async healthCheck() {
    return this.performHealthCheck('/api/v1/system/status')
  }

  async search(query: string, options?: { categories?: number[]; limit?: number }): Promise<ProwlarrSearchResult[]> {
    const params = new URLSearchParams({ query })
    if (options?.categories) {
      params.set('categories', options.categories.join(','))
    }
    if (options?.limit) {
      params.set('limit', String(options.limit))
    }

    const response = await this.fetchWithRetry(`/api/v1/search?${params}`, {
      retries: 3,
      baseDelay: 3000,
    })
    if (!response.ok) {
      throw new Error(`Prowlarr search failed: HTTP ${response.status}`)
    }

    const data = await response.json()
    const results = z.array(ProwlarrSearchResultSchema).safeParse(data)
    if (!results.success) {
      return data as ProwlarrSearchResult[]
    }
    return results.data
  }

  async getIndexers(): Promise<ProwlarrIndexer[]> {
    const response = await this.fetch('/api/v1/indexer')
    if (!response.ok) {
      throw new Error(`Failed to get indexers: HTTP ${response.status}`)
    }
    const data = await response.json()
    const results = z.array(ProwlarrIndexerSchema).safeParse(data)
    if (!results.success) {
      return data as ProwlarrIndexer[]
    }
    return results.data
  }
}
