import type { AdapterProvider } from '@/adapters/adapter-provider'
import type { PerformerRepository, PerformerWithRelations } from '@/repositories/performer-repository'
import { NotFoundError } from '@/plugins/error-handler'
import type { Performer } from '@repo/database'
import type { CreatePerformer, UpdatePerformer } from '@repo/shared-types'

/** Converts a display name to a URL-friendly slug. */
function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export class PerformerService {
  constructor(
    private readonly performerRepository: PerformerRepository,
    private readonly adapterProvider?: AdapterProvider,
  ) {}

  async findAll(): Promise<Performer[]> {
    return this.performerRepository.findAll()
  }

  async findById(id: number): Promise<Performer> {
    const performer = await this.performerRepository.findById(id)
    if (!performer) throw new NotFoundError('Performer', id)
    return performer
  }

  async getByIdWithRelations(id: number): Promise<PerformerWithRelations> {
    const performer = await this.performerRepository.findWithRelations(id)
    if (!performer) throw new NotFoundError('Performer', id)
    return performer
  }

  async findPaginated({ page, limit, search }: {
    page: number
    limit: number
    search?: string
  }): Promise<{ data: Performer[]; total: number }> {
    return this.performerRepository.findPaginatedWithSearch({ page, limit, search })
  }

  async search(query: string): Promise<Performer[]> {
    return this.performerRepository.searchByName(query)
  }

  async create(data: CreatePerformer): Promise<Performer> {
    const slug = generateSlug(data.name)
    return this.performerRepository.create({
      name: data.name,
      slug,
      aliases: data.aliases ?? null,
      bio: data.bio ?? null,
      imageUrl: data.imageUrl ?? null,
      birthDate: data.birthDate ?? null,
      nationality: data.nationality ?? null,
      ethnicity: data.ethnicity ?? null,
      gender: data.gender ?? null,
      height: data.height ?? null,
      weight: data.weight ?? null,
      measurements: data.measurements ?? null,
      hairColor: data.hairColor ?? null,
      eyeColor: data.eyeColor ?? null,
      externalIds: data.externalIds ?? null,
    })
  }

  async findOrCreateByExternalId(data: CreatePerformer): Promise<Performer> {
    // 1. Check by TPDB external ID
    if (data.externalIds?.tpdb) {
      const existing = await this.performerRepository.findByExternalId(data.externalIds.tpdb)
      if (existing) return existing
    }

    // 2. Create new (with slug dedup)
    let slug = generateSlug(data.name)
    const existingBySlug = await this.performerRepository.findBySlug(slug)
    if (existingBySlug) {
      slug = `${slug}-${Date.now()}`
    }

    return this.performerRepository.create({
      name: data.name,
      slug,
      aliases: data.aliases ?? null,
      bio: data.bio ?? null,
      imageUrl: data.imageUrl ?? null,
      birthDate: data.birthDate ?? null,
      nationality: data.nationality ?? null,
      ethnicity: data.ethnicity ?? null,
      gender: data.gender ?? null,
      height: data.height ?? null,
      weight: data.weight ?? null,
      measurements: data.measurements ?? null,
      hairColor: data.hairColor ?? null,
      eyeColor: data.eyeColor ?? null,
      externalIds: data.externalIds ?? null,
    })
  }

  async update(id: number, data: UpdatePerformer): Promise<Performer> {
    const existing = await this.performerRepository.findById(id)
    if (!existing) throw new NotFoundError('Performer', id)
    const updated = await this.performerRepository.update(id, data)
    if (!updated) throw new NotFoundError('Performer', id)
    return updated
  }

  async delete(id: number): Promise<void> {
    const deleted = await this.performerRepository.delete(id)
    if (!deleted) throw new NotFoundError('Performer', id)
  }

  /**
   * Enriches external IDs from the OTHER provider.
   * This is fire-and-forget, non-blocking.
   */
  async enrichExternalIds(performerId: number): Promise<void> {
    if (!this.adapterProvider) return

    const performer = await this.performerRepository.findById(performerId)
    if (!performer) return

    const currentIds = performer.externalIds ?? {}

    // If performer has TPDB ID but not StashDB, search StashDB by name
    if (currentIds.tpdb && !currentIds.stashdb && this.adapterProvider.stashdbAdapter) {
      try {
        const stashResults = await this.adapterProvider.stashdbAdapter.searchPerformers(performer.name)
        if (stashResults.length > 0) {
          const match = stashResults.find(
            (s) => s.name.toLowerCase() === performer.name.toLowerCase()
          ) ?? stashResults[0]!
          await this.performerRepository.update(performerId, {
            externalIds: { ...currentIds, stashdb: match.id },
          })
        }
      } catch {
        // Non-fatal background operation
      }
    }

    // If performer has StashDB ID but not TPDB, search TPDB by name
    if (currentIds.stashdb && !currentIds.tpdb && this.adapterProvider.tpdbAdapter) {
      try {
        const tpdbResults = await this.adapterProvider.tpdbAdapter.searchPerformers(performer.name)
        if (tpdbResults.length > 0) {
          const match = tpdbResults.find(
            (t) => t.name.toLowerCase() === performer.name.toLowerCase()
          ) ?? tpdbResults[0]!
          await this.performerRepository.update(performerId, {
            externalIds: { ...currentIds, tpdb: match.id },
          })
        }
      } catch {
        // Non-fatal background operation
      }
    }
  }
}
