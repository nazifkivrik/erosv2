import type { FastifyRequest, FastifyReply } from 'fastify'
import type { DiscoveryService } from '@/services/discovery-service'
import type { ProwlarrSearchResult, UnifiedPerformer, UnifiedStudio } from '@repo/shared-types'

export class DiscoveryController {
  constructor(private readonly service: DiscoveryService) {}

  async search(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { query } = request.body as { query: string }
    const results = await this.service.search({ query })
    return reply.send({ success: true, data: results })
  }

  async addDownload(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { infoHash, torrentName, magnetUri, downloadUrl } = request.body as {
      infoHash: string
      torrentName: string
      magnetUri?: string
      downloadUrl?: string
    }
    const result = await this.service.addDownload({ infoHash, torrentName, magnetUri, downloadUrl })
    return reply.send({ success: true, data: result })
  }

  async autoRelate(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { sceneId, performerId, studioId } = request.body as {
      sceneId: number
      performerId?: number
      studioId?: number
    }
    await this.service.autoRelate({ sceneId, performerId, studioId })
    return reply.send({ success: true })
  }

  async searchPerformers(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { query, provider } = request.query as { query: string; provider?: string }
    if (!query) {
      return reply.status(400).send({ success: false, error: 'Query parameter is required' })
    }
    const results = await this.service.searchPerformers({ query, provider: (provider as 'tpdb' | 'stashdb' | 'all') ?? 'all' })
    return reply.send({ success: true, data: results })
  }

  async searchStudios(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { query, provider } = request.query as { query: string; provider?: string }
    if (!query) {
      return reply.status(400).send({ success: false, error: 'Query parameter is required' })
    }
    const results = await this.service.searchStudios({ query, provider: (provider as 'tpdb' | 'stashdb' | 'all') ?? 'all' })
    return reply.send({ success: true, data: results })
  }
}