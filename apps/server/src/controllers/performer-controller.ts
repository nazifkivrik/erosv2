import type { FastifyRequest, FastifyReply } from 'fastify'
import type { PerformerService } from '@/services/performer-service'
import { CreatePerformerSchema, UpdatePerformerSchema } from '@repo/shared-types'

export class PerformerController {
  constructor(private readonly performerService: PerformerService) {}

  async list(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { page = '1', limit = '20', search } = request.query as {
      page?: string
      limit?: string
      search?: string
    }
    const pageNum = Math.max(1, parseInt(page, 10) || 1)
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20))

    const { data, total } = await this.performerService.findPaginated({
      page: pageNum,
      limit: limitNum,
      search,
    })

    return reply.send({
      success: true,
      data,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    })
  }

  async getById(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const performer = await this.performerService.getByIdWithRelations(Number(id))
    return reply.send({ success: true, data: performer })
  }

  async create(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const body = CreatePerformerSchema.parse(request.body)
    const performer = await this.performerService.findOrCreateByExternalId(body)

    // Fire-and-forget: enrich external IDs from other providers
    this.performerService.enrichExternalIds(performer.id).catch(() => {
      // Non-fatal background operation
    })

    return reply.status(201).send({ success: true, data: performer })
  }

  async update(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const body = UpdatePerformerSchema.parse(request.body)
    const performer = await this.performerService.update(Number(id), body)
    return reply.send({ success: true, data: performer })
  }

  async delete(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    await this.performerService.delete(Number(id))
    return reply.send({ success: true })
  }
}
