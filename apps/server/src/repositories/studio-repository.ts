import { eq, like, sql } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { studios, scenes, sceneStudios } from '@repo/database'
import { BaseRepository } from './base-repository'

export type StudioWithRelations = (typeof studios.$inferSelect) & {
  scenes: { id: number; title: string; coverUrl: string | null; date: string | null }[]
}

export class StudioRepository extends BaseRepository<typeof studios> {
  constructor(db: DbType) {
    super(db, studios)
  }

  async findBySlug(slug: string): Promise<(typeof studios.$inferSelect) | undefined> {
    const result = await this.db
      .select()
      .from(studios)
      .where(eq(studios.slug, slug))
      .limit(1)
    return result[0]
  }

  async findByExternalId(tpdbId: string): Promise<(typeof studios.$inferSelect) | undefined> {
    const result = await this.db
      .select()
      .from(studios)
      .where(sql`json_extract(${studios.externalIds}, '$.tpdb') = ${tpdbId}`)
      .limit(1)
    return result[0]
  }

  async searchByName(query: string): Promise<(typeof studios.$inferSelect)[]> {
    return this.db
      .select()
      .from(studios)
      .where(like(studios.name, `%${query}%`))
  }

  async findPaginatedWithSearch({ page, limit, search }: {
    page: number
    limit: number
    search?: string
  }): Promise<{ data: (typeof studios.$inferSelect)[]; total: number }> {
    const where = search ? like(studios.name, `%${search}%`) : undefined
    return this.findPaginated({ page, limit, where })
  }

  /**
   * Fetches a single studio and enriches it with related scenes
   * via three separate queries to avoid complex join result flattening.
   */
  async findWithRelations(id: number): Promise<StudioWithRelations | undefined> {
    const studio = await this.findById(id)
    if (!studio) return undefined

    const relatedScenes = await this.db
      .select({
        id: scenes.id,
        title: scenes.title,
        coverUrl: scenes.coverUrl,
        date: scenes.date,
      })
      .from(sceneStudios)
      .innerJoin(scenes, eq(scenes.id, sceneStudios.sceneId))
      .where(eq(sceneStudios.studioId, id))

    return {
      ...studio,
      scenes: relatedScenes,
    }
  }
}
