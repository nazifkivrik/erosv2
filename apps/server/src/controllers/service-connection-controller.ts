import type { FastifyRequest, FastifyReply } from 'fastify'
import type { ServiceConnectionService } from '@/services/service-connection-service'
import { createAdapter, refreshAdapters, type AdaptersFromConnections } from '@/adapters/adapter-factory'
import type { CreateServiceConnection, UpdateServiceConnection } from '@repo/shared-types'
import type { AwilixContainer } from 'awilix'
import type { AppContainer } from '../container'

export class ServiceConnectionController {
  private container: AwilixContainer<AppContainer> | null = null

  constructor(private readonly service: ServiceConnectionService) {}

  setContainer(container: AwilixContainer<AppContainer>): void {
    this.container = container
  }

  private async triggerAdapterRefresh(): Promise<AdaptersFromConnections | null> {
    if (!this.container) return null
    try {
      return await refreshAdapters({ container: this.container })
    } catch (error) {
      // Graceful error handling - don't crash if refresh fails
      console.error('Failed to refresh adapters:', error)
      return null
    }
  }

  async list(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { type } = request.query as { type?: string }
    const items = await this.service.list({ type })
    return reply.send({ success: true, data: items })
  }

  async getById(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const item = await this.service.getById({ id: Number(id) })
    return reply.send({ success: true, data: item })
  }

  async create(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const data = request.body as CreateServiceConnection
    const item = await this.service.create({ data })
    await this.triggerAdapterRefresh()
    return reply.send({ success: true, data: item })
  }

  async update(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const data = request.body as UpdateServiceConnection
    const item = await this.service.update({ id: Number(id), data })
    await this.triggerAdapterRefresh()
    return reply.send({ success: true, data: item })
  }

  async remove(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    await this.service.remove({ id: Number(id) })
    await this.triggerAdapterRefresh()
    return reply.send({ success: true })
  }

  async testConnection(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { type, provider, url, apiKey, username, password } = request.body as {
      type: string
      provider: string
      url: string
      apiKey?: string
      username?: string
      password?: string
    }

    const adapter = createAdapter({ type, provider, url, apiKey, username, password })
    if (!adapter) {
      return reply.status(400).send({ success: false, error: `Unsupported provider: ${provider}` })
    }

    const result = await adapter.healthCheck()
    return reply.send({ success: result.success, data: result })
  }
}
