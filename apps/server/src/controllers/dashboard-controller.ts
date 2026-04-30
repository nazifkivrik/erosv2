import type { FastifyRequest, FastifyReply } from 'fastify'
import type { DashboardService } from '@/services/dashboard-service'

export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  async stats(_request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const data = await this.service.getStats()
    return reply.send({ success: true, data })
  }

  async activeDownloads(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { limit } = request.query as { limit?: string }
    const parsedLimit = limit ? parseInt(limit, 10) : 10
    const data = await this.service.getActiveDownloads({ limit: parsedLimit })
    return reply.send({ success: true, data })
  }

  async recentActivity(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { limit } = request.query as { limit?: string }
    const parsedLimit = limit ? parseInt(limit, 10) : 20
    const data = await this.service.getRecentActivity({ limit: parsedLimit })
    return reply.send({ success: true, data })
  }
}