import pino from 'pino'
import type { TorrentBlacklistRepository } from '@/repositories/torrent-blacklist-repository'
import type { TorrentBlacklistItem, NewTorrentBlacklistItem } from '@repo/database'

const logger = pino({ name: 'torrent-blacklist-service' })

export class TorrentBlacklistService {
  constructor(
    private readonly repository: TorrentBlacklistRepository,
  ) {}

  async addToBlacklist(params: {
    infoHash: string
    torrentName: string
    subscriptionId?: number
    reason?: string
  }): Promise<TorrentBlacklistItem> {
    const existing = await this.repository.findByInfoHash(params.infoHash)
    if (existing) {
      logger.debug({ infoHash: params.infoHash }, 'Torrent already blacklisted')
      return existing
    }

    const data: NewTorrentBlacklistItem = {
      infoHash: params.infoHash,
      torrentName: params.torrentName,
      subscriptionId: params.subscriptionId ?? null,
      reason: params.reason ?? 'user_removed',
    }

    const item = await this.repository.create(data)
    logger.info({ infoHash: params.infoHash, id: item.id }, 'Torrent added to blacklist')
    return item
  }

  async removeFromBlacklist(id: number): Promise<boolean> {
    const result = await this.repository.delete(id)
    logger.info({ id }, 'Removed from blacklist')
    return result
  }

  async removeFromBlacklistByHash(infoHash: string): Promise<boolean> {
    const result = await this.repository.deleteByInfoHash(infoHash)
    logger.info({ infoHash }, 'Removed from blacklist by hash')
    return result
  }

  async getBlacklistForSubscription(subscriptionId: number): Promise<TorrentBlacklistItem[]> {
    return this.repository.findBySubscriptionId(subscriptionId)
  }

  async isBlacklisted(infoHash: string): Promise<boolean> {
    return this.repository.isBlacklisted(infoHash)
  }
}
