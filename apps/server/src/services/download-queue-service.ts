import type { DownloadQueueRepository } from '@/repositories/download-queue-repository'
import { NotFoundError } from '@/plugins/error-handler'
import type { DownloadQueueItem, NewDownloadQueueItem } from '@repo/database'

export class DownloadQueueService {
  constructor(private readonly repo: DownloadQueueRepository) {}

  async findById(id: number): Promise<DownloadQueueItem> {
    const item = await this.repo.findById(id)
    if (!item) throw new NotFoundError('DownloadQueueItem', id)
    return item
  }

  async findAll(): Promise<DownloadQueueItem[]> {
    return this.repo.findAll()
  }

  async findByInfoHash(infoHash: string): Promise<DownloadQueueItem | undefined> {
    return this.repo.findByInfoHash(infoHash)
  }

  async findByStatus(status: string): Promise<DownloadQueueItem[]> {
    return this.repo.findByStatus(status)
  }

  async findActive(): Promise<DownloadQueueItem[]> {
    return this.repo.findActive()
  }

  async create(data: {
    torrentGroupId?: number
    sceneId?: number
    subscriptionId?: number
    infoHash: string
    torrentName: string
    magnetUri?: string
    savePath?: string
    fileSize?: number
    maxRetries?: number
  }): Promise<DownloadQueueItem> {
    return this.repo.create({
      torrentGroupId: data.torrentGroupId ?? null,
      sceneId: data.sceneId ?? null,
      subscriptionId: data.subscriptionId ?? null,
      infoHash: data.infoHash,
      torrentName: data.torrentName,
      magnetUri: data.magnetUri ?? null,
      savePath: data.savePath ?? null,
      fileSize: data.fileSize ?? null,
      progress: 0,
      downloadSpeed: 0,
      uploadSpeed: 0,
      eta: 0,
      status: 'pending',
      errorMessage: null,
      retryCount: 0,
      maxRetries: data.maxRetries ?? 3,
    })
  }

  async updateProgress(
    id: number,
    data: {
      progress?: number
      downloadSpeed?: number
      uploadSpeed?: number
      eta?: number
      status?: string
      errorMessage?: string
    },
  ): Promise<DownloadQueueItem | undefined> {
    const existing = await this.repo.findById(id)
    if (!existing) throw new NotFoundError('DownloadQueueItem', id)

    return this.repo.update(id, {
      ...(data.progress !== undefined && { progress: data.progress }),
      ...(data.downloadSpeed !== undefined && { downloadSpeed: data.downloadSpeed }),
      ...(data.uploadSpeed !== undefined && { uploadSpeed: data.uploadSpeed }),
      ...(data.eta !== undefined && { eta: data.eta }),
      ...(data.status !== undefined && { status: data.status as NewDownloadQueueItem['status'] }),
      ...(data.errorMessage !== undefined && { errorMessage: data.errorMessage }),
    })
  }

  async pause(id: number): Promise<DownloadQueueItem> {
    const item = await this.repo.findById(id)
    if (!item) throw new NotFoundError('DownloadQueueItem', id)
    const updated = await this.repo.update(id, { status: 'paused' })
    if (!updated) throw new NotFoundError('DownloadQueueItem', id)
    return updated
  }

  async resume(id: number): Promise<DownloadQueueItem> {
    const item = await this.repo.findById(id)
    if (!item) throw new NotFoundError('DownloadQueueItem', id)
    const updated = await this.repo.update(id, { status: 'pending' })
    if (!updated) throw new NotFoundError('DownloadQueueItem', id)
    return updated
  }

  async retry(id: number): Promise<DownloadQueueItem> {
    const item = await this.repo.findById(id)
    if (!item) throw new NotFoundError('DownloadQueueItem', id)

    const newRetryCount = item.retryCount + 1
    if (newRetryCount > item.maxRetries) {
      const updated = await this.repo.update(id, { status: 'failed', retryCount: newRetryCount })
      if (!updated) throw new NotFoundError('DownloadQueueItem', id)
      return updated
    }

    const updated = await this.repo.update(id, {
      status: 'pending',
      retryCount: newRetryCount,
      errorMessage: null,
    })
    if (!updated) throw new NotFoundError('DownloadQueueItem', id)
    return updated
  }

  async remove(id: number): Promise<boolean> {
    const existing = await this.repo.findById(id)
    if (!existing) throw new NotFoundError('DownloadQueueItem', id)
    return this.repo.delete(id)
  }
}
