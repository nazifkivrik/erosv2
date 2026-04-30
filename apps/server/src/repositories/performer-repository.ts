import { eq, like, sql } from 'drizzle-orm'
import type { DbType } from '@repo/database'
import { performers, scenes, scenePerformers } from '@repo/database'
import { BaseRepository } from './base-repository'

export type PerformerWithRelations = (typeof performers.$inferSelect) & {
  scenes: { id: number; title: string; slug: string; coverUrl: string | null; date: string | null }[]
}

export class PerformerRepository extends BaseRepository<typeof performers> {
  constructor(db: DbType) {
    super(db, performers)
  }

  async findBySlug(slug: string): Promise<(typeof performers.$inferSelect) | undefined> {
    const result = await this.db
      .select()
      .from(performers)
      .where(eq(performers.slug, slug))
      .limit(1)
    return result[0]
  }

  async findByExternalId(tpdbId: string): Promise<(typeof performers.$inferSelect) | undefined> {
    const result = await this.db
      .select()
      .from(performers)
      .where(sql`json_extract(${performers.externalIds}, '$.tpdb') = ${tpdbId}`)
      .limit(1)
    return result[0]
  }

  async searchByName(query: string): Promise<(typeof performers.$inferSelect)[]> {
    return this.db
      .select()
      .from(performers)
      .where(like(performers.name, `%${query}%`))
  }

  async findPaginatedWithSearch({ page, limit, search }: {
    page: number
    limit: number
    search?: string
  }): Promise<{ data: (typeof performers.$inferSelect)[]; total: number }> {
    const where = search ? like(performers.name, `%${search}%`) : undefined
    return this.findPaginated({ page, limit, where })
  }

  /**
   * Fetches a single performer and enriches it with related scenes
   * via three separate queries to avoid complex join result flattening.
   */
  async findWithRelations(id: number): Promise<PerformerWithRelations | undefined> {
    const performer = await this.findById(id)
    if (!performer) return undefined

    const relatedScenes = await this.db
      .select({
        id: scenes.id,
        title: scenes.title,
        slug: scenes.slug,
        coverUrl: scenes.coverUrl,
        date: scenes.date,
      })
      .from(scenePerformers)
      .innerJoin(scenes, eq(scenes.id, scenePerformers.sceneId))
      .where(eq(scenePerformers.performerId, id))

    return {
      ...performer,
      scenes: relatedScenes,
    }
  }
}
