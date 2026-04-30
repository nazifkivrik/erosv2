import type { FastifyRequest, FastifyReply } from 'fastify'
import type { StudioService } from '@/services/studio-service'
import { CreateStudioSchema, UpdateStudioSchema } from '@repo/shared-types'

export class StudioController {
  constructor(private readonly studioService: StudioService) {}

  async list(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { page = '1', limit = '20', search } = request.query as {
      page?: string
      limit?: string
      search?: string
    }
    const pageNum = Math.max(1, parseInt(page, 10) || 1)
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20))

    const { data, total } = await this.studioService.findPaginated({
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
    const studio = await this.studioService.getByIdWithRelations(Number(id))
    return reply.send({ success: true, data: studio })
  }

  async create(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const body = CreateStudioSchema.parse(request.body)
    const studio = await this.studioService.findOrCreateByExternalId(body)
    return reply.status(201).send({ success: true, data: studio })
  }

  async update(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const body = UpdateStudioSchema.parse(request.body)
    const studio = await this.studioService.update(Number(id), body)
    return reply.send({ success: true, data: studio })
  }

  async delete(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    await this.studioService.delete(Number(id))
    return reply.send({ success: true })
  }
}
