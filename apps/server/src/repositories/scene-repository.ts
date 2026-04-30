import { eq, like } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { scenes, performers, studios, scenePerformers, sceneStudios, downloadQueue, sceneFiles } from '@repo/database'
import { BaseRepository } from './base-repository'

export type SceneWithRelations = (typeof scenes.$inferSelect) & {
  performers: { id: number; name: string; imageUrl: string | null }[]
  studios: { id: number; name: string; logoUrl: string | null }[]
  downloadStatus: string | null
  downloadProgress: number | null
  fileSize: number | null
  fileName: string | null
}

export class SceneRepository extends BaseRepository<typeof scenes> {
  constructor(db: DbType) {
    super(db, scenes)
  }

  async findBySlug(slug: string): Promise<(typeof scenes.$inferSelect) | undefined> {
    const result = await this.db
      .select()
      .from(scenes)
      .where(eq(scenes.slug, slug))
      .limit(1)
    return result[0]
  }

  async findPaginatedWithSearch({ page, limit, search }: {
    page: number
    limit: number
    search?: string
  }): Promise<{ data: (typeof scenes.$inferSelect)[]; total: number }> {
    const where = search ? like(scenes.title, `%${search}%`) : undefined
    return this.findPaginated({ page, limit, where })
  }

  /**
   * Fetches a single scene and enriches it with related performers and studios
   * via three separate queries to avoid complex join result flattening.
   */
  async findWithRelations(id: number): Promise<SceneWithRelations | undefined> {
    const scene = await this.findById(id)
    if (!scene) return undefined

    const relatedPerformers = await this.db
      .select({
        id: performers.id,
        name: performers.name,
        imageUrl: performers.imageUrl,
      })
      .from(scenePerformers)
      .innerJoin(performers, eq(performers.id, scenePerformers.performerId))
      .where(eq(scenePerformers.sceneId, id))

    const relatedStudios = await this.db
      .select({
        id: studios.id,
        name: studios.name,
        logoUrl: studios.logoUrl,
      })
      .from(sceneStudios)
      .innerJoin(studios, eq(studios.id, sceneStudios.studioId))
      .where(eq(sceneStudios.sceneId, id))

    // Download status
    const [dlItem] = await this.db
      .select({ status: downloadQueue.status, progress: downloadQueue.progress })
      .from(downloadQueue)
      .where(eq(downloadQueue.sceneId, id))
      .limit(1)

    // File info
    const [file] = await this.db
      .select({ fileSize: sceneFiles.fileSize, fileName: sceneFiles.fileName, filePath: sceneFiles.filePath, mimeType: sceneFiles.mimeType })
      .from(sceneFiles)
      .where(eq(sceneFiles.sceneId, id))
      .limit(1)

    return {
      ...scene,
      performers: relatedPerformers,
      studios: relatedStudios,
      downloadStatus: dlItem?.status ?? null,
      downloadProgress: dlItem?.progress ?? null,
      fileSize: file?.fileSize ?? null,
      fileName: file?.fileName ?? null,
    }
  }
}
