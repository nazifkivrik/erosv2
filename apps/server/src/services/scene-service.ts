import type { SceneRepository, SceneWithRelations } from '@/repositories/scene-repository'
import { NotFoundError } from '@/plugins/error-handler'
import type { Scene } from '@repo/database'

/** Fields that can be updated on a scene after it has been created via torrent enrichment. */
export type UpdateSceneData = {
  title?: string
  description?: string | null
  date?: string | null
  coverUrl?: string | null
  images?: string[] | null
  duration?: number | null
  nfoPath?: string | null
  folderPath?: string | null
  status?: string
  externalIds?: { tpdb?: string; stashdb?: string } | null
}

export class SceneService {
  constructor(private readonly sceneRepository: SceneRepository) {}

  async findAll(): Promise<Scene[]> {
    return this.sceneRepository.findAll()
  }

  async findById(id: number): Promise<Scene> {
    const scene = await this.sceneRepository.findById(id)
    if (!scene) throw new NotFoundError('Scene', id)
    return scene
  }

  async findWithRelations(id: number): Promise<SceneWithRelations> {
    const scene = await this.sceneRepository.findWithRelations(id)
    if (!scene) throw new NotFoundError('Scene', id)
    return scene
  }

  async findPaginated({ page, limit, search }: {
    page: number
    limit: number
    search?: string
  }): Promise<{ data: Scene[]; total: number }> {
    return this.sceneRepository.findPaginatedWithSearch({ page, limit, search })
  }

  async update(id: number, data: UpdateSceneData): Promise<Scene> {
    const existing = await this.sceneRepository.findById(id)
    if (!existing) throw new NotFoundError('Scene', id)
    const updated = await this.sceneRepository.update(id, data)
    if (!updated) throw new NotFoundError('Scene', id)
    return updated
  }

  async delete(id: number): Promise<void> {
    const deleted = await this.sceneRepository.delete(id)
    if (!deleted) throw new NotFoundError('Scene', id)
  }
}
