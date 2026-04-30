import type { ServiceConnectionRepository } from '@/repositories/service-connection-repository'
import { NotFoundError } from '@/plugins/error-handler'
import {
  CreateServiceConnectionSchema,
  UpdateServiceConnectionSchema,
  type CreateServiceConnection,
  type UpdateServiceConnection,
} from '@repo/shared-types'
import type { ServiceConnection as ServiceConnectionEntity } from '@repo/database'

// Adapter factory — lazy import to avoid circular deps
async function createAdapter(
  connection: ServiceConnectionEntity,
): Promise<{ healthCheck(): Promise<{ success: boolean; message: string; responseTimeMs?: number }> }> {
  const { QBittorrentAdapter } = await import('@/adapters/qbittorrent-adapter')
  const { ProwlarrAdapter } = await import('@/adapters/prowlarr-adapter')
  const { TPDBAdapter } = await import('@/adapters/tpdb-adapter')
  const { StashDBAdapter } = await import('@/adapters/stashdb-adapter')
  const { FlareSolverrAdapter } = await import('@/adapters/flaresolverr-adapter')

  const provider = connection.provider.toLowerCase()
  switch (provider) {
    case 'qbittorrent':
      return new QBittorrentAdapter(connection as any)
    case 'prowlarr':
      return new ProwlarrAdapter(connection as any)
    case 'tpdb':
      return new TPDBAdapter(connection as any)
    case 'stashdb':
      return new StashDBAdapter(connection as any)
    case 'flaresolverr':
      return new FlareSolverrAdapter(connection as any)
    default:
      throw new Error(`Unknown service provider: ${connection.provider}`)
  }
}

export class ServiceConnectionService {
  constructor(private readonly repo: ServiceConnectionRepository) {}

  async list({ type }: { type?: string }): Promise<ServiceConnectionEntity[]> {
    if (type) {
      return this.repo.findByType({ type })
    }
    return this.repo.findAll()
  }

  async getById({ id }: { id: number }): Promise<ServiceConnectionEntity> {
    const connection = await this.repo.findById(id)
    if (!connection) throw new NotFoundError('ServiceConnection', id)
    return connection
  }

  async create({ data }: { data: CreateServiceConnection }): Promise<ServiceConnectionEntity> {
    const parsed = CreateServiceConnectionSchema.parse(data)
    return this.repo.create(parsed as any)
  }

  async update({ id, data }: { id: number; data: UpdateServiceConnection }): Promise<ServiceConnectionEntity> {
    const existing = await this.repo.findById(id)
    if (!existing) throw new NotFoundError('ServiceConnection', id)

    const parsed = UpdateServiceConnectionSchema.parse(data)
    const updated = await this.repo.update(id, parsed as any)
    if (!updated) throw new NotFoundError('ServiceConnection', id)
    return updated
  }

  async remove({ id }: { id: number }): Promise<boolean> {
    const existing = await this.repo.findById(id)
    if (!existing) throw new NotFoundError('ServiceConnection', id)
    return this.repo.delete(id)
  }

  async getActiveByType({ type }: { type: string }): Promise<ServiceConnectionEntity[]> {
    const active = await this.repo.findActive()
    return active.filter((conn) => conn.type === type)
  }

  async getActiveConnections(): Promise<ServiceConnectionEntity[]> {
    return this.repo.findActive()
  }

  async testConnection({ id }: { id: number }): Promise<{ success: boolean; message: string; responseTimeMs?: number }> {
    const connection = await this.repo.findById(id)
    if (!connection) throw new NotFoundError('ServiceConnection', id)

    const adapter = await createAdapter(connection)
    const result = await adapter.healthCheck()

    await this.repo.update(id, {
      lastTestedAt: new Date(),
      lastStatus: result.success ? 'ok' : 'error',
    } as any)

    return result
  }
}