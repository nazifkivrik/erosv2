import type { SubscriptionRepository } from '@/repositories/subscription-repository'
import type { PerformerRepository } from '@/repositories/performer-repository'
import type { StudioRepository } from '@/repositories/studio-repository'
import type { AdapterProvider } from '@/adapters/adapter-provider'
import type { DbType } from '@repo/database'
import { performers, studios, qualityProfiles, torrentGroups, scenes, scenePerformers, sceneStudios, subscriptions, downloadQueue, sceneFiles } from '@repo/database'
import { eq, desc, inArray, ne, or, and } from 'drizzle-orm'
import { NotFoundError, ConflictError } from '@/plugins/error-handler'
import type { Subscription, NewSubscription, TorrentGroup } from '@repo/database'
import type { SceneWithRelations } from '@/repositories/scene-repository'
import fs from 'fs/promises'

export type SubscriptionPerformer = {
  id: number
  name: string
  imageUrl: string | null
  bio: string | null
  birthDate: string | null
  nationality: string | null
  aliases: string[] | null
  ethnicity: string | null
  gender: string | null
  height: number | null
  weight: number | null
  measurements: string | null
  hairColor: string | null
  eyeColor: string | null
}
export type SubscriptionStudio = {
  id: number
  name: string
  logoUrl: string | null
  description: string | null
  websiteUrl: string | null
  aliases: string[] | null
}
export type SubscriptionQualityProfile = { id: number; name: string }

export type SubscriptionWithRelations = Omit<Subscription, 'performerId' | 'studioId' | 'qualityProfileId'> & {
  performer: SubscriptionPerformer | null
  studio: SubscriptionStudio | null
  qualityProfile: SubscriptionQualityProfile | null
}

export class SubscriptionService {
  constructor(
    private readonly repo: SubscriptionRepository,
    private readonly db: DbType,
    private readonly adapterProvider: AdapterProvider,
    private readonly performerRepo?: PerformerRepository,
    private readonly studioRepo?: StudioRepository,
  ) {}

  async findById(id: number): Promise<Subscription> {
    const sub = await this.repo.findById(id)
    if (!sub) throw new NotFoundError('Subscription', id)
    return sub
  }

  async findAll(): Promise<Subscription[]> {
    return this.repo.findAll()
  }

  async findByUserId(userId: number): Promise<SubscriptionWithRelations[]> {
    const subs = await this.repo.findByUserId(userId)
    return this.mergeRelations(subs)
  }

  private async mergeRelations(subs: Subscription[]): Promise<SubscriptionWithRelations[]> {
    return Promise.all(subs.map(async (sub) => this.mergeSingleRelation(sub)))
  }

  private async mergeSingleRelation(sub: Subscription): Promise<SubscriptionWithRelations> {
    let performer: SubscriptionPerformer | null = null
    let studio: SubscriptionStudio | null = null
    let qualityProfile: SubscriptionQualityProfile | null = null

    if (sub.performerId) {
      const p = await this.db.select().from(performers).where(eq(performers.id, sub.performerId)).limit(1)
      if (p[0]) {
        performer = {
          id: p[0].id,
          name: p[0].name,
          imageUrl: p[0].imageUrl,
          bio: p[0].bio,
          birthDate: p[0].birthDate,
          nationality: p[0].nationality,
          aliases: p[0].aliases,
          ethnicity: p[0].ethnicity,
          gender: p[0].gender,
          height: p[0].height,
          weight: p[0].weight,
          measurements: p[0].measurements,
          hairColor: p[0].hairColor,
          eyeColor: p[0].eyeColor,
        }
      }
    }

    if (sub.studioId) {
      const s = await this.db.select().from(studios).where(eq(studios.id, sub.studioId)).limit(1)
      if (s[0]) {
        studio = {
          id: s[0].id,
          name: s[0].name,
          logoUrl: s[0].logoUrl,
          description: s[0].description,
          websiteUrl: s[0].websiteUrl,
          aliases: s[0].aliases,
        }
      }
    }

    if (sub.qualityProfileId) {
      const qp = await this.db.select().from(qualityProfiles).where(eq(qualityProfiles.id, sub.qualityProfileId)).limit(1)
      if (qp[0]) {
        qualityProfile = { id: qp[0].id, name: qp[0].name }
      }
    }

    const { performerId, studioId, qualityProfileId, ...rest } = sub
    return {
      ...rest,
      performer,
      studio,
      qualityProfile,
    }
  }

  async findActive(): Promise<Subscription[]> {
    return this.repo.findActive()
  }

  async create(data: {
    userId: number
    type: string
    performerId?: number
    studioId?: number
    qualityProfileId?: number
  }): Promise<Subscription> {
    // Check for existing subscription
    if (data.performerId) {
      const existing = await this.repo.findByPerformerId(data.performerId)
      if (existing) throw new ConflictError('Subscription', 'This performer is already subscribed')
    }
    if (data.studioId) {
      const existing = await this.repo.findByStudioId(data.studioId)
      if (existing) throw new ConflictError('Subscription', 'This studio is already subscribed')
    }

    const subscription = await this.repo.create({
      userId: data.userId,
      type: data.type as NewSubscription['type'],
      performerId: data.performerId ?? null,
      studioId: data.studioId ?? null,
      qualityProfileId: data.qualityProfileId ?? null,
      status: 'active',
      lastSearchedAt: null,
    })

    // Fire-and-forget metadata enrichment from TPDB
    if (data.performerId) {
      void this.enrichPerformerMetadata(data.performerId)
    } else if (data.studioId) {
      void this.enrichStudioMetadata(data.studioId)
    }

    return subscription
  }

  private async enrichPerformerMetadata(performerId: number): Promise<void> {
    if (!this.adapterProvider.tpdbAdapter || !this.performerRepo) return
    try {
      const performer = await this.performerRepo.findById(performerId)
      if (!performer) return

      const results = await this.adapterProvider.tpdbAdapter.searchPerformers(performer.name)
      const match = results.find((r) => r.name.toLowerCase() === performer.name.toLowerCase())
      if (!match) return

      const existingExternalIds = performer.externalIds ?? {}
      await this.performerRepo.update(performerId, {
        imageUrl: match.image ?? performer.imageUrl,
        bio: match.bio ?? performer.bio,
        birthDate: match.extras?.birthday ?? performer.birthDate,
        nationality: match.extras?.nationality ?? performer.nationality,
        ethnicity: match.extras?.ethnicity ?? performer.ethnicity,
        gender: match.extras?.gender ?? performer.gender,
        height: match.extras?.height ?? performer.height,
        weight: match.extras?.weight ?? performer.weight,
        measurements: match.extras?.measurements ?? performer.measurements,
        hairColor: match.extras?.hair_colour ?? performer.hairColor,
        eyeColor: match.extras?.eye_colour ?? performer.eyeColor,
        aliases: match.aliases ?? performer.aliases,
        externalIds: { tpdb: match.id, ...existingExternalIds },
      })
    } catch (error) {
      console.error('Failed to enrich performer metadata:', error)
    }
  }

  private async enrichStudioMetadata(studioId: number): Promise<void> {
    if (!this.adapterProvider.tpdbAdapter || !this.studioRepo) return
    try {
      const studio = await this.studioRepo.findById(studioId)
      if (!studio) return

      const results = await this.adapterProvider.tpdbAdapter.searchSites(studio.name)
      const match = results.find((r) => r.name.toLowerCase() === studio.name.toLowerCase())
      if (!match) return

      const existingExternalIds = studio.externalIds ?? {}
      await this.studioRepo.update(studioId, {
        externalIds: { tpdb: match.id, ...existingExternalIds },
      })
    } catch (error) {
      console.error('Failed to enrich studio metadata:', error)
    }
  }

  async update(id: number, data: { qualityProfileId?: number; status?: string }): Promise<Subscription | undefined> {
    const existing = await this.repo.findById(id)
    if (!existing) throw new NotFoundError('Subscription', id)

    return this.repo.update(id, {
      ...(data.qualityProfileId !== undefined && { qualityProfileId: data.qualityProfileId }),
      ...(data.status !== undefined && { status: data.status as NewSubscription['status'] }),
    })
  }

  async delete(id: number): Promise<boolean> {
    const existing = await this.repo.findById(id)
    if (!existing) throw new NotFoundError('Subscription', id)

    // 1. Get all scene IDs linked to this subscription via torrent_groups
    const linkedGroups = await this.db
      .select({ sceneId: torrentGroups.sceneId })
      .from(torrentGroups)
      .where(eq(torrentGroups.subscriptionId, id))

    const sceneIds = linkedGroups.map((g) => g.sceneId).filter((id): id is number => id !== null)

    // 2. Delete torrent groups for this subscription (cascade handles members)
    if (linkedGroups.length > 0) {
      await this.db.delete(torrentGroups).where(eq(torrentGroups.subscriptionId, id))
    }

    // 3. Delete download queue items for this subscription
    await this.db.delete(downloadQueue).where(eq(downloadQueue.subscriptionId, id))

    // 4. Find orphaned scenes (no other subscription references them)
    for (const sceneId of sceneIds) {
      const isOrphan = await this.isSceneOrphaned(sceneId, id)
      if (isOrphan) {
        // Delete scene files from disk
        const [scene] = await this.db.select({ folderPath: scenes.folderPath }).from(scenes).where(eq(scenes.id, sceneId)).limit(1)
        if (scene?.folderPath) {
          try {
            await fs.rm(scene.folderPath, { recursive: true, force: true })
          } catch {
            /* ignore disk errors */
          }
        }
        // Delete scene (cascade handles scene_performers, scene_studios, scene_files)
        await this.db.delete(scenes).where(eq(scenes.id, sceneId))
      }
    }

    // 5. Delete subscription
    return this.repo.delete(id)
  }

  private async isSceneOrphaned(sceneId: number, excludingSubscriptionId: number): Promise<boolean> {
    // Get performer IDs and studio IDs linked to this scene
    const scenePerfs = await this.db
      .select({ performerId: scenePerformers.performerId })
      .from(scenePerformers)
      .where(eq(scenePerformers.sceneId, sceneId))

    const sceneStuds = await this.db
      .select({ studioId: sceneStudios.studioId })
      .from(sceneStudios)
      .where(eq(sceneStudios.sceneId, sceneId))

    const performerIds = scenePerfs.map((p) => p.performerId)
    const studioIds = sceneStuds.map((s) => s.studioId)

    if (performerIds.length === 0 && studioIds.length === 0) return true

    // Check if any OTHER subscription (not the one being deleted) references these performers/studios
    const conditions = []
    if (performerIds.length > 0) {
      conditions.push(inArray(subscriptions.performerId, performerIds))
    }
    if (studioIds.length > 0) {
      conditions.push(inArray(subscriptions.studioId, studioIds))
    }

    // Count OTHER subscriptions matching
    const otherSubs = await this.db
      .select({ id: subscriptions.id })
      .from(subscriptions)
      .where(and(ne(subscriptions.id, excludingSubscriptionId), or(...conditions)))

    return otherSubs.length === 0
  }

  async pause(id: number): Promise<Subscription> {
    const sub = await this.repo.findById(id)
    if (!sub) throw new NotFoundError('Subscription', id)
    const updated = await this.repo.update(id, { status: 'paused' })
    if (!updated) throw new NotFoundError('Subscription', id)
    return updated
  }

  async resume(id: number): Promise<Subscription> {
    const sub = await this.repo.findById(id)
    if (!sub) throw new NotFoundError('Subscription', id)
    const updated = await this.repo.update(id, { status: 'active' })
    if (!updated) throw new NotFoundError('Subscription', id)
    return updated
  }

  async getWithRelations(id: number): Promise<SubscriptionWithRelations> {
    const subscription = await this.findById(id)
    return this.mergeSingleRelation(subscription)
  }

  async getTorrentGroupsBySubscription(subscriptionId: number): Promise<TorrentGroup[]> {
    await this.findById(subscriptionId)
    return this.db
      .select()
      .from(torrentGroups)
      .where(eq(torrentGroups.subscriptionId, subscriptionId))
      .orderBy(desc(torrentGroups.createdAt))
  }

  async getScenesBySubscription(subscriptionId: number): Promise<SceneWithRelations[]> {
    await this.findById(subscriptionId)

    const groups = await this.db
      .select({ sceneId: torrentGroups.sceneId })
      .from(torrentGroups)
      .where(eq(torrentGroups.subscriptionId, subscriptionId))

    let sceneIds = groups.map((g) => g.sceneId).filter((id): id is number => id !== null)

    // Fallback: if no torrent_groups records, find scenes via performer/studio relationship
    if (sceneIds.length === 0) {
      const sub = await this.findById(subscriptionId)
      if (sub.performerId) {
        const performerScenes = await this.db
          .select({ sceneId: scenePerformers.sceneId })
          .from(scenePerformers)
          .where(eq(scenePerformers.performerId, sub.performerId))
        sceneIds = performerScenes.map((s) => s.sceneId)
      } else if (sub.studioId) {
        const studioScenes = await this.db
          .select({ sceneId: sceneStudios.sceneId })
          .from(sceneStudios)
          .where(eq(sceneStudios.studioId, sub.studioId))
        sceneIds = studioScenes.map((s) => s.sceneId)
      }
    }

    if (sceneIds.length === 0) return []

    const scenesResult = await this.db
      .select()
      .from(scenes)
      .where(inArray(scenes.id, sceneIds))

    const result: SceneWithRelations[] = []
    for (const scene of scenesResult) {
      const relatedPerformers = await this.db
        .select({
          id: performers.id,
          name: performers.name,
          imageUrl: performers.imageUrl,
        })
        .from(scenePerformers)
        .innerJoin(performers, eq(performers.id, scenePerformers.performerId))
        .where(eq(scenePerformers.sceneId, scene.id))

      const relatedStudios = await this.db
        .select({
          id: studios.id,
          name: studios.name,
          logoUrl: studios.logoUrl,
        })
        .from(sceneStudios)
        .innerJoin(studios, eq(studios.id, sceneStudios.studioId))
        .where(eq(sceneStudios.sceneId, scene.id))

      const [dlItem] = await this.db
        .select({ status: downloadQueue.status, progress: downloadQueue.progress })
        .from(downloadQueue)
        .where(eq(downloadQueue.sceneId, scene.id))
        .limit(1)

      const [file] = await this.db
        .select({ fileSize: sceneFiles.fileSize, fileName: sceneFiles.fileName })
        .from(sceneFiles)
        .where(eq(sceneFiles.sceneId, scene.id))
        .limit(1)

      result.push({
        ...scene,
        performers: relatedPerformers,
        studios: relatedStudios,
        downloadStatus: dlItem?.status ?? null,
        downloadProgress: dlItem?.progress ?? null,
        fileSize: file?.fileSize ?? null,
        fileName: file?.fileName ?? null,
      })
    }

    return result
  }
}
