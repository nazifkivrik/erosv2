/**
 * Organizes completed downloads:
 * - Move completed torrents to scene folders (via qBittorrent setLocation)
 * - Keep seeding via qBittorrent
 * - Update scene_file records
 * - Clean up old torrents after X days
 */

import * as fs from 'fs'
import pino from 'pino'

const logger = pino({ name: 'file-organizer' })
import { eq } from 'drizzle-orm'
import type { QBittorrentAdapter } from '@/adapters/qbittorrent-adapter'
import type { SceneRepository } from '@/repositories/scene-repository'
import type { SettingsRepository } from '@/repositories/settings-repository'
import type { DbType } from '@repo/database'
import { sceneFiles, downloadQueue } from '@repo/database'
import type { SceneFile } from '@repo/database'

export interface MoveFileResult {
  success: boolean
  sceneFile?: SceneFile
  error?: string
}

export interface OrganizeResult {
  success: boolean
  movedFiles: number
  errors: string[]
}

export class FileOrganizer {
  constructor(
    private readonly db: DbType,
    private readonly qbitAdapter: QBittorrentAdapter | null,
    private readonly sceneRepo: SceneRepository,
    private readonly settingsRepo: SettingsRepository,
  ) {}

  async moveFile(params: {
    infoHash: string
    sourcePath: string
    sceneId: number
    fileName: string
    fileSize: number
  }): Promise<MoveFileResult> {
    const scene = await this.sceneRepo.findById(params.sceneId)
    if (!scene) {
      return { success: false, error: `Scene ${params.sceneId} not found` }
    }

    if (!scene.folderPath) {
      return { success: false, error: `Scene ${params.sceneId} has no folder path set` }
    }

    // Ensure destination folder exists (enrichment creates it, but be safe)
    fs.mkdirSync(scene.folderPath, { recursive: true })

    const extension = this.getExtension(params.fileName)
    const destFileName = `${scene.slug}${extension}`
    const destPath = `${scene.folderPath}/${destFileName}`

    try {
      if (!this.qbitAdapter) {
        return { success: false, error: 'Torrent client not configured' }
      }
      await this.qbitAdapter.setTorrentLocation(params.infoHash, scene.folderPath)

      // Check if scene_file already exists for this scene (dedup)
      const existing = await this.findSceneFileBySceneId(params.sceneId)
      if (existing) {
        logger.debug({ sceneId: params.sceneId }, 'Scene file already exists, skipping insert')
        return { success: true, sceneFile: existing }
      }

      const mimeType = this.getMimeType(extension)

      const [sceneFile] = await this.db.insert(sceneFiles).values({
        sceneId: params.sceneId,
        filePath: destPath,
        fileName: destFileName,
        fileSize: params.fileSize,
        mimeType,
        isPrimary: true,
      }).returning()

      return { success: true, sceneFile }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to move file',
      }
    }
  }

  async organizeCompletedDownloads(): Promise<OrganizeResult> {
    const result: OrganizeResult = {
      success: true,
      movedFiles: 0,
      errors: [],
    }

    if (!this.qbitAdapter) return result

    const torrents = await this.qbitAdapter.getTorrents()

    // completion_on > 0 is qBittorrent's authoritative completion indicator
    // regardless of state name (e.g., stalledUP, seeding, uploading, etc.)
    const completedTorrents = torrents.filter((t) => t.completion_on > 0)

    for (const torrent of completedTorrents) {
      try {
        const queueItem = await this.findQueueItemByHash(torrent.hash)
        if (!queueItem || !queueItem.sceneId) {
          continue
        }

        const existingSceneFile = await this.findSceneFileBySceneId(queueItem.sceneId)
        if (existingSceneFile) {
          logger.debug({ sceneId: queueItem.sceneId }, 'Scene file already exists, skipping organize')
          continue
        }

        const scene = await this.sceneRepo.findById(queueItem.sceneId)
        if (!scene?.folderPath) {
          continue
        }

        const files = await this.qbitAdapter.getTorrentFiles(torrent.hash)
        for (const file of files) {
          if (file.name && !file.name.includes('/')) {
            const moveResult = await this.moveFile({
              infoHash: torrent.hash,
              sourcePath: `${torrent.save_path}/${file.name}`,
              sceneId: queueItem.sceneId,
              fileName: file.name,
              fileSize: file.size,
            })

            if (moveResult.success) {
              result.movedFiles++
            }
          }
        }
      } catch (error) {
        result.errors.push(
          `Torrent ${torrent.hash}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        )
      }
    }

    return result
  }

  async cleanupOldTorrents(retentionDays?: number): Promise<{ deleted: number; errors: string[] }> {
    const days = retentionDays ?? (await this.getRetentionDays())
    const result = { deleted: 0, errors: [] as string[] }

    if (!this.qbitAdapter) return result

    const torrents = await this.qbitAdapter.getTorrents()
    const cutoffTime = Date.now() / 1000 - days * 24 * 60 * 60

    for (const torrent of torrents) {
      if (torrent.completion_on > 0 && torrent.completion_on < cutoffTime) {
        try {
          await this.qbitAdapter.deleteTorrent(torrent.hash, false)
          result.deleted++
        } catch (error) {
          result.errors.push(
            `Failed to delete ${torrent.hash}: ${error instanceof Error ? error.message : 'Unknown'}`,
          )
        }
      }
    }

    return result
  }

  async getRetentionDays(): Promise<number> {
    const setting = await this.settingsRepo.findByKey('torrent_retention_days')
    if (setting) {
      const value = parseInt(setting.value, 10)
      if (!isNaN(value) && value > 0) {
        return value
      }
    }
    return 30
  }

  private async findSceneFileBySceneId(sceneId: number): Promise<SceneFile | null> {
    const result = await this.db
      .select()
      .from(sceneFiles)
      .where(eq(sceneFiles.sceneId, sceneId))
      .limit(1)
    return result[0] ?? null
  }

  private async findQueueItemByHash(hash: string): Promise<{ sceneId: number | null } | null> {
    // qBittorrent returns lowercase hashes, DB may store uppercase — compare case-insensitively
    const result = await this.db
      .select({ sceneId: downloadQueue.sceneId })
      .from(downloadQueue)
      .where(eq(downloadQueue.infoHash, hash))
      .limit(1)
    if (result[0]) return result[0]

    // Fallback: try opposite case
    const altHash = hash === hash.toUpperCase()
      ? hash.toLowerCase()
      : hash.toUpperCase()
    const altResult = await this.db
      .select({ sceneId: downloadQueue.sceneId })
      .from(downloadQueue)
      .where(eq(downloadQueue.infoHash, altHash))
      .limit(1)
    return altResult[0] ?? null
  }

  private getExtension(fileName: string): string {
    const lastDot = fileName.lastIndexOf('.')
    if (lastDot === -1) return ''
    return fileName.substring(lastDot)
  }

  private getMimeType(extension: string): string {
    const mimeTypes: Record<string, string> = {
      '.mp4': 'video/mp4',
      '.mkv': 'video/x-matroska',
      '.avi': 'video/x-msvideo',
      '.mov': 'video/quicktime',
      '.wmv': 'video/x-ms-wmv',
      '.webm': 'video/webm',
    }
    return mimeTypes[extension.toLowerCase()] ?? 'video/mp4'
  }
}