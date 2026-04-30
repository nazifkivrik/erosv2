import type { SettingsRepository } from '@/repositories/settings-repository'

export class SettingsService {
  constructor(private readonly settingsRepo: SettingsRepository) {}

  async get(key: string): Promise<string | undefined> {
    const setting = await this.settingsRepo.findByKey(key)
    return setting?.value
  }

  async getAll(): Promise<Record<string, string>> {
    const all = await this.settingsRepo.findAll()
    const map: Record<string, string> = {}
    for (const s of all) {
      map[s.key] = s.value
    }
    return map
  }

  async getByCategory(category: string): Promise<Record<string, string>> {
    const items = await this.settingsRepo.findByCategory(category)
    const map: Record<string, string> = {}
    for (const s of items) {
      map[s.key] = s.value
    }
    return map
  }

  async set(key: string, value: string, category: string, description?: string): Promise<void> {
    await this.settingsRepo.upsert({ key, value, category, description })
  }

  async setBulk(
    items: Array<{ key: string; value: string; category: string; description?: string }>,
  ): Promise<void> {
    await this.settingsRepo.upsertBulk(items)
  }
}