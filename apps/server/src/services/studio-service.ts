import type { StudioRepository } from '@/repositories/studio-repository'
import type { StudioWithRelations } from '@/repositories/studio-repository'
import { NotFoundError } from '@/plugins/error-handler'
import type { Studio } from '@repo/database'
import type { CreateStudio, UpdateStudio } from '@repo/shared-types'

/** Converts a display name to a URL-friendly slug. */
function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export class StudioService {
  constructor(private readonly studioRepository: StudioRepository) {}

  async findAll(): Promise<Studio[]> {
    return this.studioRepository.findAll()
  }

  async findById(id: number): Promise<Studio> {
    const studio = await this.studioRepository.findById(id)
    if (!studio) throw new NotFoundError('Studio', id)
    return studio
  }

  async getByIdWithRelations(id: number): Promise<StudioWithRelations> {
    const studio = await this.studioRepository.findWithRelations(id)
    if (!studio) throw new NotFoundError('Studio', id)
    return studio
  }

  async findPaginated({ page, limit, search }: {
    page: number
    limit: number
    search?: string
  }): Promise<{ data: Studio[]; total: number }> {
    return this.studioRepository.findPaginatedWithSearch({ page, limit, search })
  }

  async search(query: string): Promise<Studio[]> {
    return this.studioRepository.searchByName(query)
  }

  async create(data: CreateStudio): Promise<Studio> {
    const slug = generateSlug(data.name)
    return this.studioRepository.create({
      name: data.name,
      slug,
      aliases: data.aliases ?? null,
      description: data.description ?? null,
      logoUrl: data.logoUrl ?? null,
      websiteUrl: data.websiteUrl ?? null,
      externalIds: data.externalIds ?? null,
    })
  }

  async findOrCreateByExternalId(data: CreateStudio): Promise<Studio> {
    // 1. Check by TPDB external ID
    if (data.externalIds?.tpdb) {
      const existing = await this.studioRepository.findByExternalId(data.externalIds.tpdb)
      if (existing) return existing
    }

    // 2. Create new (with slug dedup)
    let slug = generateSlug(data.name)
    const existingBySlug = await this.studioRepository.findBySlug(slug)
    if (existingBySlug) {
      slug = `${slug}-${Date.now()}`
    }

    return this.studioRepository.create({
      name: data.name,
      slug,
      aliases: data.aliases ?? null,
      description: data.description ?? null,
      logoUrl: data.logoUrl ?? null,
      websiteUrl: data.websiteUrl ?? null,
      externalIds: data.externalIds ?? null,
    })
  }

  async update(id: number, data: UpdateStudio): Promise<Studio> {
    const existing = await this.studioRepository.findById(id)
    if (!existing) throw new NotFoundError('Studio', id)
    const updated = await this.studioRepository.update(id, data)
    if (!updated) throw new NotFoundError('Studio', id)
    return updated
  }

  async delete(id: number): Promise<void> {
    const deleted = await this.studioRepository.delete(id)
    if (!deleted) throw new NotFoundError('Studio', id)
  }
}
