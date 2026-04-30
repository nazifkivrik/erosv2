import { asValue, type AwilixContainer } from 'awilix'
import type { ServiceConnection as ServiceConnectionRecord } from '@repo/database'
import type { ServiceConnection } from '@repo/shared-types'
import { QBittorrentAdapter } from './qbittorrent-adapter'
import { ProwlarrAdapter } from './prowlarr-adapter'
import { TPDBAdapter } from './tpdb-adapter'
import { StashDBAdapter } from './stashdb-adapter'
import { FlareSolverrAdapter } from './flaresolverr-adapter'
import type { ServiceAdapter } from './base-adapter'
import type { QBittorrentAdapter as QBittorrentAdapterType } from './qbittorrent-adapter'
import type { ProwlarrAdapter as ProwlarrAdapterType } from './prowlarr-adapter'
import type { TPDBAdapter as TPDBAdapterType } from './tpdb-adapter'
import type { StashDBAdapter as StashDBAdapterType } from './stashdb-adapter'
import type { AppContainer } from '../container'
import { AdapterProvider } from './adapter-provider'

interface CreateAdapterParams {
  type: string
  provider: string
  url: string
  apiKey?: string | null
  username?: string | null
  password?: string | null
}

export function createAdapter({
  type,
  provider,
  url,
  apiKey = null,
  username = null,
  password = null,
}: CreateAdapterParams): ServiceAdapter | null {
  if (!type || !provider || !url) return null

  const now = Date.now()

  const connection: ServiceConnection = {
    id: 0,
    name: `${provider}_test`,
    type,
    provider,
    url,
    apiKey,
    username,
    password,
    isActive: true,
    config: null,
    lastTestedAt: null,
    lastStatus: null,
    createdAt: now,
    updatedAt: now,
  }

  const p = provider.toLowerCase()

  if (type === 'torrent_client' && p === 'qbittorrent') {
    return new QBittorrentAdapter(connection)
  }

  if (type === 'indexer' && p === 'prowlarr') {
    return new ProwlarrAdapter(connection)
  }

  if (type === 'metadata_provider' && p === 'tpdb') {
    return new TPDBAdapter(connection)
  }

  if (type === 'metadata_provider' && p === 'stashdb') {
    return new StashDBAdapter(connection)
  }

  if (type === 'utility' && p === 'flaresolverr') {
    return new FlareSolverrAdapter(connection)
  }

  return null
}

export function createAdapterFromConnection(
  record: ServiceConnectionRecord,
): ServiceAdapter | null {
  const connection: ServiceConnection = {
    id: record.id,
    name: record.name,
    type: record.type,
    provider: record.provider,
    url: record.url,
    apiKey: record.apiKey ?? null,
    username: record.username ?? null,
    password: record.password ?? null,
    isActive: record.isActive,
    config: record.config ?? null,
    lastTestedAt: record.lastTestedAt ? record.lastTestedAt.getTime() : null,
    lastStatus: record.lastStatus ?? null,
    createdAt: record.createdAt.getTime(),
    updatedAt: record.updatedAt.getTime(),
  }

  if (!connection.type || !connection.provider) return null

  const p = connection.provider.toLowerCase()

  if (connection.type === 'torrent_client' && p === 'qbittorrent') {
    return new QBittorrentAdapter(connection)
  }

  if (connection.type === 'indexer' && p === 'prowlarr') {
    return new ProwlarrAdapter(connection)
  }

  if (connection.type === 'metadata_provider' && p === 'tpdb') {
    return new TPDBAdapter(connection)
  }

  if (connection.type === 'metadata_provider' && p === 'stashdb') {
    return new StashDBAdapter(connection)
  }

  return null
}

interface CreateAdaptersFromConnectionsParams {
  connections: ServiceConnectionRecord[]
}

export interface AdaptersFromConnections {
  qbitAdapter: QBittorrentAdapterType | null
  prowlarrAdapter: ProwlarrAdapterType | null
  tpdbAdapter: TPDBAdapterType | null
  stashdbAdapter: StashDBAdapterType | null
}

export function createAdaptersFromConnections({
  connections,
}: CreateAdaptersFromConnectionsParams): AdaptersFromConnections {
  const result: AdaptersFromConnections = {
    qbitAdapter: null,
    prowlarrAdapter: null,
    tpdbAdapter: null,
    stashdbAdapter: null,
  }

  for (const record of connections) {
    if (!record.isActive) continue

    const adapter = createAdapterFromConnection(record)
    if (!adapter) continue

    if (adapter.type === 'torrent_client' && adapter.provider.toLowerCase() === 'qbittorrent' && !result.qbitAdapter) {
      result.qbitAdapter = adapter as QBittorrentAdapterType
    } else if (adapter.type === 'indexer' && adapter.provider.toLowerCase() === 'prowlarr' && !result.prowlarrAdapter) {
      result.prowlarrAdapter = adapter as ProwlarrAdapterType
    } else if (adapter.type === 'metadata_provider' && adapter.provider.toLowerCase() === 'tpdb' && !result.tpdbAdapter) {
      result.tpdbAdapter = adapter as TPDBAdapterType
    } else if (adapter.type === 'metadata_provider' && adapter.provider.toLowerCase() === 'stashdb' && !result.stashdbAdapter) {
      result.stashdbAdapter = adapter as StashDBAdapterType
    }
  }

  return result
}

export interface RefreshAdaptersParams {
  container: AwilixContainer<AppContainer>
}

export async function refreshAdapters({
  container,
}: RefreshAdaptersParams): Promise<AdaptersFromConnections> {
  const serviceConnectionRepository = container.cradle.serviceConnectionRepository
  const activeConnections = await serviceConnectionRepository.findActive()
  const newAdapters = createAdaptersFromConnections({ connections: activeConnections })

  // Re-register adapters in the container
  container.register({
    qbitAdapter: asValue(newAdapters.qbitAdapter),
    prowlarrAdapter: asValue(newAdapters.prowlarrAdapter),
    tpdbAdapter: asValue(newAdapters.tpdbAdapter),
    stashdbAdapter: asValue(newAdapters.stashdbAdapter),
  })

  // Update the AdapterProvider so all services see the new adapters
  const adapterProvider = container.cradle.adapterProvider
  adapterProvider.update(newAdapters)

  return newAdapters
}