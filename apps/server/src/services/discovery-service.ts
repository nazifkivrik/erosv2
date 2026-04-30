import type { AdapterProvider } from '@/adapters/adapter-provider'
import type { DownloadQueueRepository } from '@/repositories/download-queue-repository'
import type { SceneRepository } from '@/repositories/scene-repository'
import type { ProwlarrSearchResult, UnifiedPerformer, UnifiedStudio } from '@repo/shared-types'

export class DiscoveryService {
  constructor(
    private readonly adapterProvider: AdapterProvider,
    private readonly downloadQueueRepo: DownloadQueueRepository,
    private readonly sceneRepo: SceneRepository,
  ) {}

  async search({ query }: { query: string }): Promise<ProwlarrSearchResult[]> {
    if (!this.adapterProvider.prowlarrAdapter) {
      throw new Error('Prowlarr adapter not configured. Please configure Prowlarr in settings.')
    }
    return this.adapterProvider.prowlarrAdapter.search(query)
  }

  async addDownload({
    infoHash,
    torrentName,
    magnetUri,
    downloadUrl,
  }: {
    infoHash: string
    torrentName: string
    magnetUri?: string
    downloadUrl?: string
  }): Promise<{ success: boolean; message?: string }> {
    if (!this.adapterProvider.qbitAdapter) {
      throw new Error('qBittorrent adapter not configured. Please configure qBittorrent in settings.')
    }

    const result = await this.adapterProvider.qbitAdapter.addTorrent({
      magnetUri,
      torrentUrl: downloadUrl,
    })

    // Create download queue entry
    await this.downloadQueueRepo.create({
      infoHash,
      torrentName,
      magnetUri: magnetUri ?? null,
      status: 'queued',
      progress: 0,
      downloadSpeed: 0,
      uploadSpeed: 0,
      eta: 0,
      errorMessage: null,
      retryCount: 0,
    })

    return result
  }

  async autoRelate({
    sceneId,
    performerId,
    studioId,
  }: {
    sceneId: number
    performerId?: number
    studioId?: number
  }): Promise<boolean> {
    // For now, this is a simple update - in a full implementation,
    // this would handle the scene_performers and scene_studios junction tables
    const scene = await this.sceneRepo.findById(sceneId)
    if (!scene) {
      throw new Error(`Scene not found: ${sceneId}`)
    }

    // Update the scene with performer/studio info if provided
    // Note: The actual junction table handling would be done via separate methods
    // This is a placeholder for the auto-relate functionality
    return true
  }

  async searchPerformers({
    query,
    provider = 'all',
  }: {
    query: string
    provider?: 'tpdb' | 'stashdb' | 'all'
  }): Promise<UnifiedPerformer[]> {
    const results: UnifiedPerformer[] = []

    if ((provider === 'tpdb' || provider === 'all') && this.adapterProvider.tpdbAdapter) {
      try {
        const tpdbResults = await this.adapterProvider.tpdbAdapter.searchPerformers(query)
        for (const p of tpdbResults) {
          results.push({
            name: p.name,
            image: p.image ?? null,
            bio: p.bio ?? null,
            birthDate: p.extras?.birthday ?? null,
            nationality: p.extras?.nationality ?? null,
            ethnicity: p.extras?.ethnicity ?? null,
            gender: p.extras?.gender ?? null,
            height: p.extras?.height ?? null,
            weight: p.extras?.weight ?? null,
            measurements: p.extras?.measurements ?? null,
            hairColor: p.extras?.hair_colour ?? null,
            eyeColor: p.extras?.eye_colour ?? null,
            aliases: p.aliases ?? null,
            provider: 'tpdb',
            externalIds: { tpdb: p.id },
            rawData: p,
          })
        }
      } catch {
        // Non-fatal
      }
    }

    if ((provider === 'stashdb' || provider === 'all') && this.adapterProvider.stashdbAdapter) {
      try {
        const stashResults = await this.adapterProvider.stashdbAdapter.searchPerformers(query)
        for (const p of stashResults) {
          results.push({
            name: p.name,
            image: p.image_path ?? null,
            bio: null,
            birthDate: p.birth_date ?? null,
            nationality: p.country ?? null,
            ethnicity: null,
            gender: null,
            provider: 'stashdb',
            externalIds: { stashdb: p.id },
            rawData: p,
          })
        }
      } catch {
        // Non-fatal
      }
    }

    return results
  }

  async searchStudios({
    query,
    provider = 'all',
  }: {
    query: string
    provider?: 'tpdb' | 'stashdb' | 'all'
  }): Promise<UnifiedStudio[]> {
    const results: UnifiedStudio[] = []

    if ((provider === 'tpdb' || provider === 'all') && this.adapterProvider.tpdbAdapter) {
      try {
        const tpdbResults = await this.adapterProvider.tpdbAdapter.searchSites(query)
        for (const s of tpdbResults) {
          results.push({
            name: s.name,
            image: null,
            url: s.url ?? null,
            description: null,
            provider: 'tpdb',
            externalIds: { tpdb: s.id },
            rawData: s,
          })
        }
      } catch {
        // Non-fatal
      }
    }

    // StashDB doesn't have a separate studio search in the current adapter
    // Only TPDB for studios

    return results
  }
}
