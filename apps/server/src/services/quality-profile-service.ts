import type { QualityProfileRepository } from '@/repositories/quality-profile-repository'
import { NotFoundError } from '@/plugins/error-handler'
import type { QualityProfile, NewQualityProfile } from '@repo/database'

export class QualityProfileService {
  constructor(private readonly repo: QualityProfileRepository) {}

  async findById(id: number): Promise<QualityProfile> {
    const profile = await this.repo.findById(id)
    if (!profile) throw new NotFoundError('QualityProfile', id)
    return profile
  }

  async findAll(): Promise<QualityProfile[]> {
    return this.repo.findAll()
  }

  async findByUserId(userId: number): Promise<QualityProfile[]> {
    return this.repo.findByUserId(userId)
  }

  async findDefault(userId: number): Promise<QualityProfile | undefined> {
    return this.repo.findDefault(userId)
  }

  async create(data: { name: string; userId: number; isDefault?: boolean; preferences: unknown[] }): Promise<QualityProfile> {
    if (data.isDefault) {
      await this.repo.clearDefault(data.userId)
    }
    return this.repo.create({
      name: data.name,
      userId: data.userId,
      isDefault: data.isDefault ?? false,
      preferences: data.preferences as NewQualityProfile['preferences'],
    })
  }

  async update(
    id: number,
    data: { name?: string; isDefault?: boolean; preferences?: unknown[] },
  ): Promise<QualityProfile | undefined> {
    const existing = await this.repo.findById(id)
    if (!existing) throw new NotFoundError('QualityProfile', id)

    if (data.isDefault) {
      await this.repo.clearDefault(existing.userId)
    }

    return this.repo.update(id, {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
      ...(data.preferences !== undefined && { preferences: data.preferences as NewQualityProfile['preferences'] }),
    })
  }

  async delete(id: number): Promise<boolean> {
    const existing = await this.repo.findById(id)
    if (!existing) throw new NotFoundError('QualityProfile', id)
    return this.repo.delete(id)
  }

  async setDefault(id: number): Promise<QualityProfile> {
    const existing = await this.repo.findById(id)
    if (!existing) throw new NotFoundError('QualityProfile', id)

    await this.repo.clearDefault(existing.userId)
    const updated = await this.repo.update(id, { isDefault: true })
    if (!updated) throw new NotFoundError('QualityProfile', id)
    return updated
  }
}
