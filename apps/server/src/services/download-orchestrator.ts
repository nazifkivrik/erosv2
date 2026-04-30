/**
 * Orchestrates the download flow:
 * - Add torrents to qBittorrent
 * - Track download progress
 * - Handle completion
 * - Manage retries
 */

import pino from 'pino'
import type { AdapterProvider } from '@/adapters/adapter-provider'
import type { DownloadQueueRepository } from '@/repositories/download-queue-repository'
import type { TorrentBlacklistService } from '@/services/torrent-blacklist-service'
import type { DownloadQueueItem, NewDownloadQueueItem, DbType } from '@repo/database'
import type { TorrentGroupMember } from './torrent-grouping-service'

const logger = pino({ name: 'download-orchestrator' })

export interface AddDownloadResult {
  success: boolean
  downloadQueueItem?: DownloadQueueItem
  error?: string
}

export interface CompletionResult {
  success: boolean
  infoHash: string
  error?: string
}

export class DownloadOrchestrator {
  constructor(
    private readonly db: DbType,
    private readonly adapterProvider: AdapterProvider,
    private readonly downloadQueueRepo: DownloadQueueRepository,
    private readonly torrentBlacklistService: TorrentBlacklistService,
  ) {}

  async addDownload(params: {
    torrentGroupId?: number
    sceneId?: number
    subscriptionId?: number
    torrent: TorrentGroupMember
    savePath?: string
  }): Promise<AddDownloadResult> {
    logger.info({ params: { torrentGroupId: params.torrentGroupId, sceneId: params.sceneId, subscriptionId: params.subscriptionId, torrentTitle: params.torrent.title } }, 'Adding download')

    if (!this.adapterProvider.qbitAdapter) {
      return { success: false, error: 'Torrent client not configured' }
    }

    if (!params.torrent.infoHash || params.torrent.infoHash.trim() === '') {
      return { success: false, error: 'Cannot add torrent without infoHash' }
    }

    const existing = await this.downloadQueueRepo.findByInfoHash(params.torrent.infoHash)
    if (existing) {
      return { success: false, error: 'Torrent already in queue' }
    }

    const result = await this.adapterProvider.qbitAdapter.addTorrent({
      magnetUri: params.torrent.magnetUri ?? undefined,
      torrentUrl: params.torrent.downloadUrl ?? undefined,
      savePath: params.savePath,
      tags: params.subscriptionId ? `subscription:${params.subscriptionId}` : undefined,
    })

    if (!result.success) {
      return { success: false, error: result.message ?? 'Failed to add torrent to client' }
    }

    const queueItem = await this.downloadQueueRepo.create({
      torrentGroupId: params.torrentGroupId ?? null,
      sceneId: params.sceneId ?? null,
      subscriptionId: params.subscriptionId ?? null,
      infoHash: params.torrent.infoHash,
      torrentName: params.torrent.title,
      magnetUri: params.torrent.magnetUri ?? null,
      savePath: params.savePath ?? null,
      fileSize: params.torrent.size,
      maxRetries: 3,
    })

    logger.info({ downloadQueueItemId: queueItem.id }, 'Download added successfully')
    return { success: true, downloadQueueItem: queueItem }
  }

  async updateProgress(): Promise<void> {
    logger.info('Updating download progress')

    if (!this.adapterProvider.qbitAdapter) return

    const activeItems = await this.downloadQueueRepo.findNotCompleted()
    logger.info({ activeItemCount: activeItems.length }, 'Found active download items')
    if (activeItems.length === 0) return

    const torrents = await this.adapterProvider.qbitAdapter.getTorrents()
    logger.info({ torrentsInClient: torrents.length }, 'Retrieved torrents from qBit')
    const torrentMap = new Map(torrents.map((t) => [t.hash.toLowerCase(), t]))

    for (const item of activeItems) {
      const torrent = torrentMap.get(item.infoHash.toLowerCase())

      if (!torrent) {
        continue
      }

      const state = this.mapTorrentState(torrent.state)

      if (state === 'seeding') {
        await this.downloadQueueRepo.update(item.id, {
          progress: 100,
          downloadSpeed: 0,
          uploadSpeed: torrent.upspeed,
          eta: 0,
          status: 'completed' as NewDownloadQueueItem['status'],
          completedAt: new Date(),
          errorMessage: null,
        })
        continue
      }

      if (state === 'failed') {
        await this.downloadQueueRepo.update(item.id, {
          status: 'failed' as NewDownloadQueueItem['status'],
          errorMessage: `qBit state: ${torrent.state}`,
        })
        continue
      }

      await this.downloadQueueRepo.update(item.id, {
        progress: Math.round(torrent.progress * 100),
        downloadSpeed: torrent.dlspeed,
        uploadSpeed: torrent.upspeed,
        eta: torrent.eta,
        status: state as NewDownloadQueueItem['status'],
        errorMessage: null,
      })
    }

    logger.info({
      updated: activeItems.length,
      states: torrents.map((t) => ({ hash: t.hash.substring(0, 8), state: t.state, progress: t.progress })),
    }, 'Download progress update completed')
  }

  async handleCompletion(infoHash: string): Promise<CompletionResult> {
    logger.info({ infoHash }, 'Handling download completion')

    const item = await this.downloadQueueRepo.findByInfoHash(infoHash)
    if (!item) {
      return { success: false, infoHash, error: 'Download queue item not found' }
    }

    await this.downloadQueueRepo.update(item.id, {
      status: 'completed',
      completedAt: new Date(),
    })

    logger.info({ itemId: item.id }, 'Download completion handled')
    return { success: true, infoHash }
  }

  async retryDownload(id: number): Promise<DownloadQueueItem> {
    logger.info({ id }, 'Retrying download')

    if (!this.adapterProvider.qbitAdapter) {
      throw new Error('Torrent client not configured')
    }

    const item = await this.downloadQueueRepo.findById(id)
    if (!item) {
      throw new Error(`Download queue item ${id} not found`)
    }

    if (item.retryCount >= item.maxRetries) {
      await this.downloadQueueRepo.update(id, {
        status: 'failed',
        errorMessage: 'Max retries exceeded',
      })
      throw new Error(`Download ${id} failed after ${item.maxRetries} retries`)
    }

    const result = await this.adapterProvider.qbitAdapter.addTorrent({
      magnetUri: item.magnetUri ?? undefined,
      savePath: item.savePath ?? undefined,
    })

    if (!result.success) {
      await this.downloadQueueRepo.update(id, {
        status: 'failed',
        errorMessage: result.message ?? 'Retry failed',
      })
      throw new Error(`Retry failed: ${result.message}`)
    }

    const updated = await this.downloadQueueRepo.update(id, {
      status: 'queued',
      retryCount: item.retryCount + 1,
      errorMessage: null,
    })

    if (!updated) {
      throw new Error(`Failed to update download queue item ${id}`)
    }

    logger.info({ id, newStatus: updated.status }, 'Download retry successful')
    return updated
  }

  async pauseDownload(id: number): Promise<DownloadQueueItem> {
    logger.info({ id }, 'Pausing download')

    if (!this.adapterProvider.qbitAdapter) {
      throw new Error('Torrent client not configured')
    }

    const item = await this.downloadQueueRepo.findById(id)
    if (!item) {
      throw new Error(`Download queue item ${id} not found`)
    }

    await this.adapterProvider.qbitAdapter.pauseTorrent(item.infoHash)

    const updated = await this.downloadQueueRepo.update(id, { status: 'paused' })
    if (!updated) {
      throw new Error(`Failed to pause download ${id}`)
    }

    logger.info({ id, newStatus: updated.status }, 'Download paused')
    return updated
  }

  async resumeDownload(id: number): Promise<DownloadQueueItem> {
    logger.info({ id }, 'Resuming download')

    if (!this.adapterProvider.qbitAdapter) {
      throw new Error('Torrent client not configured')
    }

    const item = await this.downloadQueueRepo.findById(id)
    if (!item) {
      throw new Error(`Download queue item ${id} not found`)
    }

    await this.adapterProvider.qbitAdapter.resumeTorrent(item.infoHash)

    const updated = await this.downloadQueueRepo.update(id, { status: 'pending' })
    if (!updated) {
      throw new Error(`Failed to resume download ${id}`)
    }

    logger.info({ id, newStatus: updated.status }, 'Download resumed')
    return updated
  }

  async removeDownload(id: number, deleteFiles = false, blacklist = false): Promise<boolean> {
    logger.info({ id, deleteFiles }, 'Removing download')

    const item = await this.downloadQueueRepo.findById(id)
    if (!item) {
      throw new Error(`Download queue item ${id} not found`)
    }

    // Remove from qBittorrent (if adapter available)
    if (this.adapterProvider.qbitAdapter) {
      try {
        await this.adapterProvider.qbitAdapter.deleteTorrent(item.infoHash, deleteFiles)
      } catch (error) {
        // If torrent not found in client, still allow database removal
        const message = error instanceof Error ? error.message : String(error)
        if (message.includes('Not found') || message.includes('404') || message.includes('failed')) {
          logger.warn({ id, infoHash: item.infoHash }, 'Torrent not found in qBittorrent, removing from database anyway')
        } else {
          // Re-throw other errors (e.g., auth failures, network issues)
          throw error
        }
      }
    }

    // Remove from database
    await this.downloadQueueRepo.delete(id)

    // Only add to blacklist when explicitly requested (ban action)
    if (blacklist) {
      await this.torrentBlacklistService.addToBlacklist({
        infoHash: item.infoHash,
        torrentName: item.torrentName,
        subscriptionId: item.subscriptionId ?? undefined,
        reason: 'user_banned',
      })
    }

    logger.info({ id }, 'Download removed')
    return true
  }

  private mapTorrentState(state: string): string {
    const stateLower = state.toLowerCase()

    if (
      stateLower.includes('downloading') ||
      stateLower.includes('metaine') ||
      stateLower.includes('forced') ||
      stateLower.includes('checking')
    ) {
      return 'downloading'
    }
    if (stateLower.includes('stalledup')) {
      return 'seeding'
    }
    if (stateLower.includes('stalleddl')) {
      return 'downloading'
    }
    if (stateLower.includes('seeding') || stateLower.includes('upload') || stateLower.includes('complete')) {
      return 'seeding'
    }
    if (stateLower.includes('paused') || stateLower.includes('stopped')) {
      return 'paused'
    }
    if (stateLower.includes('error') || stateLower.includes('missing') || stateLower.includes('failed')) {
      return 'failed'
    }

    return 'queued'
  }
}
