import type { FastifyRequest, FastifyReply } from 'fastify'
import type { SceneService, UpdateSceneData } from '@/services/scene-service'

export class SceneController {
  constructor(private readonly sceneService: SceneService) {}

  async list(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { page = '1', limit = '20', search } = request.query as {
      page?: string
      limit?: string
      search?: string
    }
    const pageNum = Math.max(1, parseInt(page, 10) || 1)
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20))

    const { data, total } = await this.sceneService.findPaginated({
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
    // Return the enriched scene including linked performers and studios
    const scene = await this.sceneService.findWithRelations(Number(id))
    return reply.send({ success: true, data: scene })
  }

  async update(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const body = request.body as UpdateSceneData
    const scene = await this.sceneService.update(Number(id), body)
    return reply.send({ success: true, data: scene })
  }

  async delete(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    await this.sceneService.delete(Number(id))
    return reply.send({ success: true })
  }
}
