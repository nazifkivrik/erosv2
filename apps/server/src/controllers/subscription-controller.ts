import type { FastifyRequest, FastifyReply } from 'fastify'
import type { SubscriptionService } from '@/services/subscription-service'
import type { TorrentBlacklistService } from '@/services/torrent-blacklist-service'

export class SubscriptionController {
  constructor(
    private readonly service: SubscriptionService,
    private readonly torrentBlacklistService: TorrentBlacklistService,
  ) {}

  async list(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const userId = request.session.user!.id
    const subscriptions = await this.service.findByUserId(userId)
    return reply.send({ success: true, data: subscriptions })
  }

  async getById(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const result = await this.service.getWithRelations(Number(id))
    return reply.send({ success: true, data: result })
  }

  async create(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const userId = request.session.user!.id
    const { type, performerId, studioId, qualityProfileId } = request.body as {
      type: string
      performerId?: number
      studioId?: number
      qualityProfileId?: number
    }
    const subscription = await this.service.create({ userId, type, performerId, studioId, qualityProfileId })
    return reply.status(201).send({ success: true, data: subscription })
  }

  async update(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const { qualityProfileId, status } = request.body as { qualityProfileId?: number; status?: string }
    const subscription = await this.service.update(Number(id), { qualityProfileId, status })
    return reply.send({ success: true, data: subscription })
  }

  async delete(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    await this.service.delete(Number(id))
    return reply.send({ success: true })
  }

  async pause(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const subscription = await this.service.pause(Number(id))
    return reply.send({ success: true, data: subscription })
  }

  async resume(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const subscription = await this.service.resume(Number(id))
    return reply.send({ success: true, data: subscription })
  }

  async getTorrentGroups(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const torrentGroups = await this.service.getTorrentGroupsBySubscription(Number(id))
    return reply.send({ success: true, data: torrentGroups })
  }

  async getScenes(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const scenes = await this.service.getScenesBySubscription(Number(id))
    return reply.send({ success: true, data: scenes })
  }

  async getBlacklist(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const blacklist = await this.torrentBlacklistService.getBlacklistForSubscription(Number(id))
    return reply.send({ success: true, data: blacklist })
  }
}
