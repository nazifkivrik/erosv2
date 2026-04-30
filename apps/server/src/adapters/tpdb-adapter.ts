import { BaseAdapter } from './base-adapter'
import type { TPDBScene, TPDBPerformer } from '@repo/shared-types'
import type { ServiceConnection } from '@repo/shared-types'
import { getLogger } from '@/lib/logger'

const logger = getLogger('tpdb-adapter')

export class TPDBAdapter extends BaseAdapter {
  readonly type = 'metadata_provider'
  readonly provider = 'tpdb'

  constructor(connection: ServiceConnection) {
    super(connection)
  }

  protected override getDefaultHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.connection.apiKey ?? ''}`,
    }
  }

  override async healthCheck() {
    return this.performHealthCheck('/sites')
  }

  async searchScenes(query: string, page: number = 1, perPage: number = 20): Promise<TPDBScene[]> {
    const response = await this.fetch(
      `/scenes?q=${encodeURIComponent(query)}&page=${page}&per_page=${perPage}`
    )
    if (!response.ok) {
      throw new Error(`TPDB scene search failed: HTTP ${response.status}`)
    }
    const json = await response.json() as { data?: TPDBScene[] }
    const scenes = json?.data ?? []
    return Array.isArray(scenes) ? scenes : []
  }

  async getScene(tpdbId: string): Promise<TPDBScene | undefined> {
    const response = await this.fetch(`/scenes/${tpdbId}`)
    if (!response.ok) return undefined
    const json = await response.json() as { data?: TPDBScene }
    return json?.data
  }

  async searchPerformers(query: string, page: number = 1, perPage: number = 20): Promise<TPDBPerformer[]> {
    const response = await this.fetch(
      `/performers?q=${encodeURIComponent(query)}&page=${page}&per_page=${perPage}`
    )
    if (!response.ok) {
      throw new Error(`TPDB performer search failed: HTTP ${response.status}`)
    }
    const json = await response.json() as { data?: TPDBPerformer[] }
    const performers = json?.data ?? []
    return Array.isArray(performers) ? performers : []
  }

  async getPerformer(tpdbId: string): Promise<TPDBPerformer | undefined> {
    const response = await this.fetch(`/performers/${tpdbId}`)
    if (!response.ok) return undefined
    const json = await response.json() as { data?: TPDBPerformer }
    return json?.data
  }

  async searchSites(query: string): Promise<Array<{ id: string; name: string; url: string | null }>> {
    const response = await this.fetch(`/sites?q=${encodeURIComponent(query)}`)
    if (!response.ok) {
      throw new Error(`TPDB site search failed: HTTP ${response.status}`)
    }
    const json = await response.json() as { data?: Array<{ id: string; name: string; url: string | null }> }
    const sites = json?.data ?? []
    return Array.isArray(sites) ? sites : []
  }

  async getPerformerScenes(
    identifier: string,
    page: number = 1,
    perPage: number = 100,
  ): Promise<TPDBScene[]> {
    const response = await this.fetch(
      `/performers/${identifier}/scenes?page=${page}&per_page=${perPage}`,
    )
    if (!response.ok) {
      logger.warn(`getPerformerScenes failed for ${identifier}: HTTP ${response.status}`)
      return []
    }
    const json = await response.json() as { data?: TPDBScene[] }
    const scenes = json?.data ?? []
    return Array.isArray(scenes) ? scenes : []
  }

  async getPerformerScenesAll(identifier: string): Promise<TPDBScene[]> {
    const firstPage = await this.getPerformerScenes(identifier, 1)
    if (firstPage.length === 0) return []

    // Fetch meta to get total pages
    const response = await this.fetch(`/performers/${identifier}/scenes?page=1&per_page=1`)
    if (!response.ok) return firstPage
    const json = await response.json() as { meta?: { last?: number } }
    const totalPages = json?.meta?.last ?? 1

    if (totalPages <= 1) return firstPage

    const pages: Array<Promise<TPDBScene[]>> = []
    for (let p = 2; p <= totalPages; p++) {
      pages.push(this.getPerformerScenes(identifier, p))
    }

    // Batch concurrent requests in groups of 3
    const results: TPDBScene[][] = []
    for (let i = 0; i < pages.length; i += 3) {
      const batch = pages.slice(i, i + 3)
      results.push(...(await Promise.all(batch)))
    }

    return [firstPage, ...results].flat()
  }
}
