import type { FastifyRequest, FastifyReply } from 'fastify'
import type { DownloadQueueService } from '@/services/download-queue-service'
import type { DownloadOrchestrator } from '@/services/download-orchestrator'

export class DownloadQueueController {
  constructor(
    private readonly service: DownloadQueueService,
    private readonly orchestrator: DownloadOrchestrator,
  ) {}

  async list(_request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const items = await this.service.findAll()
    return reply.send({ success: true, data: items })
  }

  async getById(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const item = await this.service.findById(Number(id))
    return reply.send({ success: true, data: item })
  }

  async pause(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    try {
      const item = await this.orchestrator.pauseDownload(Number(id))
      return reply.send({ success: true, data: item })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to pause download'
      return reply.send({ success: false, error: message })
    }
  }

  async resume(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    try {
      const item = await this.orchestrator.resumeDownload(Number(id))
      return reply.send({ success: true, data: item })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to resume download'
      return reply.send({ success: false, error: message })
    }
  }

  async retry(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    try {
      const item = await this.orchestrator.retryDownload(Number(id))
      return reply.send({ success: true, data: item })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to retry download'
      return reply.send({ success: false, error: message })
    }
  }

  async remove(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { id } = request.params as { id: string }
    const { blacklist } = request.query as { blacklist?: string }
    try {
      await this.orchestrator.removeDownload(Number(id), false, blacklist === 'true')
      return reply.send({ success: true })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to remove download'
      request.log.warn({ err: error, id }, 'Failed to remove download')
      return reply.status(400).send({ success: false, error: message })
    }
  }

  async bulkAction(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
    const { action, ids } = request.body as { action: string; ids: number[] }

    if (!Array.isArray(ids) || ids.length === 0) {
      return reply.status(400).send({ success: false, error: 'ids must be a non-empty array' })
    }

    const validActions = ['pause', 'resume', 'remove', 'remove_blacklist']
    if (!validActions.includes(action)) {
      return reply.status(400).send({ success: false, error: `action must be one of: ${validActions.join(', ')}` })
    }

    const results: { id: number; success: boolean; error?: string }[] = []

    for (const id of ids) {
      try {
        switch (action) {
          case 'pause':
            await this.orchestrator.pauseDownload(id)
            break
          case 'resume':
            await this.orchestrator.resumeDownload(id)
            break
          case 'remove':
            await this.orchestrator.removeDownload(id)
            break
          case 'remove_blacklist':
            await this.orchestrator.removeDownload(id, false, true)
            break
        }
        results.push({ id, success: true })
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error'
        results.push({ id, success: false, error: message })
        request.log.warn({ err: error, id, action }, 'Bulk action failed for item')
      }
    }

    const successCount = results.filter((r) => r.success).length
    const failureCount = results.filter((r) => !r.success).length

    return reply.send({
      success: failureCount === 0,
      data: { successCount, failureCount, results },
      error: failureCount > 0 ? `${failureCount} of ${ids.length} operations failed` : undefined,
    })
  }
}