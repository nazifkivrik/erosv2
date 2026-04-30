import type { FastifyRequest, FastifyReply } from 'fastify'
import type { TorrentBlacklistService } from '@/services/torrent-blacklist-service'

export class TorrentBlacklistController {
  constructor(
    private readonly service: TorrentBlacklistService,
  ) {}

  async list(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { subscriptionId } = request.query as { subscriptionId?: string }

    if (!subscriptionId) {
      return reply.status(400).send({ success: false, error: 'subscriptionId is required' })
    }

    const items = await this.service.getBlacklistForSubscription(Number(subscriptionId))
    return reply.send({ success: true, data: items })
  }

  async remove(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }

    try {
      const result = await this.service.removeFromBlacklist(Number(id))
      return reply.send({ success: result })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to remove from blacklist'
      return reply.status(400).send({ success: false, error: message })
    }
  }

  async check(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { infoHash } = request.query as { infoHash?: string }

    if (!infoHash) {
      return reply.status(400).send({ success: false, error: 'infoHash is required' })
    }

    const isBlacklisted = await this.service.isBlacklisted(infoHash)
    return reply.send({ success: true, data: { isBlacklisted } })
  }
}
