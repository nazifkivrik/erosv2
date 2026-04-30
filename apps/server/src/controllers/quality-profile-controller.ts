import type { FastifyRequest, FastifyReply } from 'fastify'
import type { QualityProfileService } from '@/services/quality-profile-service'

export class QualityProfileController {
  constructor(private readonly service: QualityProfileService) {}

  async list(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const userId = request.session.user!.id
    const profiles = await this.service.findByUserId(userId)
    return reply.send({ success: true, data: profiles })
  }

  async getById(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const profile = await this.service.findById(Number(id))
    return reply.send({ success: true, data: profile })
  }

  async create(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const userId = request.session.user!.id
    const { name, preferences, isDefault } = request.body as {
      name: string
      preferences: unknown[]
      isDefault?: boolean
    }
    const profile = await this.service.create({ name, userId, preferences, isDefault })
    return reply.status(201).send({ success: true, data: profile })
  }

  async update(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const { name, preferences, isDefault } = request.body as {
      name?: string
      preferences?: unknown[]
      isDefault?: boolean
    }
    const profile = await this.service.update(Number(id), { name, preferences, isDefault })
    return reply.send({ success: true, data: profile })
  }

  async delete(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    await this.service.delete(Number(id))
    return reply.send({ success: true })
  }

  async setDefault(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const profile = await this.service.setDefault(Number(id))
    return reply.send({ success: true, data: profile })
  }
}
