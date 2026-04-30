'use client'
import { useState, useCallback, useDeferredValue } from 'react'
import { useCreatePerformer } from '@/hooks/use-performers'
import { useCreateStudio } from '@/hooks/use-studios'
import { useSearchPerformers, useSearchStudios } from '@/hooks/use-discovery'
import { useCreateSubscription } from '@/hooks/use-subscriptions'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Search, Star, Building2, Globe } from 'lucide-react'
import { toast } from 'sonner'
import Image from 'next/image'
import type { UnifiedPerformer, UnifiedStudio } from '@repo/shared-types'
import { cn } from '@/lib/utils'
import { SubscribeDialog } from './subscribe-dialog'

function TPDBPerformerCard({
  performer,
  onClick,
}: {
  performer: UnifiedPerformer
  onClick: (performer: UnifiedPerformer) => void
}): JSX.Element {
  const initial = performer.name.charAt(0).toUpperCase()

  return (
    <button
      type="button"
      onClick={() => onClick(performer)}
      className={cn(
        'group relative overflow-hidden rounded-xl bg-card text-card-foreground',
        'hover:scale-[1.02] transition-transform duration-200 cursor-pointer',
        'border border-transparent hover:border-primary/20',
        'text-left w-full'
      )}
    >
      {/* Image area with portrait aspect ratio */}
      <div className="aspect-[3/4] relative bg-muted overflow-hidden">
        {performer.image ? (
          <Image
            src={performer.image}
            alt={performer.name}
            fill
            className="object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
            <span className="text-5xl font-bold text-primary/40">{initial}</span>
          </div>
        )}

        {/* Gradient overlay at bottom */}
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

        {/* Provider badge */}
        <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-medium bg-black/50 text-white/80">
          {performer.provider.toUpperCase()}
        </div>

        {/* Name and info over image */}
        <div className="absolute bottom-0 left-0 right-0 p-3">
          <h3 className="font-semibold text-white truncate drop-shadow-md line-clamp-1">
            {performer.name}
          </h3>
          {performer.nationality && (
            <p className="text-[10px] text-white/60 truncate mt-0.5">
              {performer.nationality}
            </p>
          )}
        </div>

        {/* Subscribe overlay on hover */}
        <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 transition-transform duration-200 bg-gradient-to-t from-primary/90 to-primary/70 p-3 flex items-center justify-center">
          <span className="flex items-center gap-1.5 text-sm font-medium text-white">
            <Star className="h-4 w-4" />
            Subscribe
          </span>
        </div>
      </div>

      {/* Bio below image */}
      {performer.bio && (
        <div className="p-3 pt-1.5">
          <p className="text-xs text-muted-foreground line-clamp-2">{performer.bio}</p>
        </div>
      )}
    </button>
  )
}

function TPDBStudioCard({
  studio,
  onClick,
}: {
  studio: UnifiedStudio
  onClick: (studio: UnifiedStudio) => void
}): JSX.Element {
  return (
    <button
      type="button"
      onClick={() => onClick(studio)}
      className={cn(
        'group relative overflow-hidden rounded-xl bg-card text-card-foreground',
        'hover:scale-[1.02] transition-transform duration-200 cursor-pointer',
        'border border-transparent hover:border-primary/20',
        'text-left w-full'
      )}
    >
      {/* Studio icon area with landscape aspect ratio */}
      <div className="aspect-[2/1] relative bg-gradient-to-br from-primary/10 via-primary/5 to-transparent overflow-hidden">
        {studio.image ? (
          <Image
            src={studio.image}
            alt={studio.name}
            fill
            className="object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Building2 className="h-16 w-16 text-primary/30" />
          </div>
        )}

        {/* Provider badge */}
        <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-medium bg-black/50 text-white/80">
          {studio.provider.toUpperCase()}
        </div>

        {/* Subscribe overlay on hover */}
        <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 transition-transform duration-200 bg-gradient-to-t from-primary/90 to-primary/70 p-3 flex items-center justify-center">
          <span className="flex items-center gap-1.5 text-sm font-medium text-white">
            <Star className="h-4 w-4" />
            Subscribe
          </span>
        </div>
      </div>

      {/* Studio info below */}
      <div className="p-3">
        <h3 className="font-semibold truncate">{studio.name}</h3>
        {studio.url && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">{studio.url}</p>
        )}
      </div>
    </button>
  )
}

export function SearchView(): JSX.Element {
  const [searchQuery, setSearchQuery] = useState('')
  const deferredQuery = useDeferredValue(searchQuery)
  const [activeTab, setActiveTab] = useState<'all' | 'performers' | 'studios'>('all')
  const [provider, setProvider] = useState<'tpdb' | 'stashdb' | 'all'>('all')
  const [subscribeTarget, setSubscribeTarget] = useState<{
    type: 'performer' | 'studio'
    // Unified performer/studio data
    unifiedData: UnifiedPerformer | UnifiedStudio
    // Adapter-agnostic display data for the dialog
    displayData: {
      name: string
      image?: string | null
      bio?: string | null
      birthDate?: string | null
      nationality?: string | null
      ethnicity?: string | null
      gender?: string | null
      height?: number | null
      weight?: number | null
      measurements?: string | null
      hairColor?: string | null
      eyeColor?: string | null
      aliases?: string[] | null
      careerStart?: number | null
      url?: string | null
      description?: string | null
    }
  } | null>(null)

  const createSubscription = useCreateSubscription()
  const createPerformer = useCreatePerformer()
  const createStudio = useCreateStudio()

  const { data: tpdbPerformersData, isLoading: tpdbPerformersLoading } = useSearchPerformers({
    query: deferredQuery,
    provider,
    enabled: searchQuery.length > 0,
  })
  const { data: tpdbStudiosData, isLoading: tpdbStudiosLoading } = useSearchStudios({
    query: deferredQuery,
    provider,
    enabled: searchQuery.length > 0,
  })

  const tpdbPerformers = tpdbPerformersData?.data ?? []
  const tpdbStudios = tpdbStudiosData?.data ?? []

  const hasSearchQuery = searchQuery.length > 0
  const hasResults = tpdbPerformers.length > 0 || tpdbStudios.length > 0
  const isLoading = tpdbPerformersLoading || tpdbStudiosLoading

  const handleCardClick = useCallback(
    (type: 'performer' | 'studio', data: UnifiedPerformer | UnifiedStudio) => {
      if (type === 'performer') {
        const performer = data as UnifiedPerformer
        setSubscribeTarget({
          type: 'performer',
          unifiedData: performer,
          displayData: {
            name: performer.name,
            image: performer.image,
            bio: performer.bio,
            birthDate: performer.birthDate,
            nationality: performer.nationality,
            ethnicity: performer.ethnicity,
            gender: performer.gender,
            height: performer.height,
            weight: performer.weight,
            measurements: performer.measurements,
            hairColor: performer.hairColor,
            eyeColor: performer.eyeColor,
            aliases: performer.aliases,
          },
        })
      } else {
        const studio = data as UnifiedStudio
        setSubscribeTarget({
          type: 'studio',
          unifiedData: studio,
          displayData: {
            name: studio.name,
            image: studio.image,
            url: studio.url,
            description: studio.description,
          },
        })
      }
    },
    []
  )

  const handleConfirmSubscribe = useCallback(
    ({ qualityProfileId }: { qualityProfileId?: number }) => {
      if (!subscribeTarget) return

      const isPerformer = subscribeTarget.type === 'performer'
      const unifiedData = subscribeTarget.unifiedData

      if (isPerformer) {
        const performer = unifiedData as UnifiedPerformer
        createPerformer.mutate(
          {
            name: performer.name,
            imageUrl: performer.image ?? undefined,
            bio: performer.bio ?? undefined,
            birthDate: performer.birthDate ?? undefined,
            nationality: performer.nationality ?? undefined,
            ethnicity: performer.ethnicity ?? undefined,
            gender: performer.gender ?? undefined,
            height: performer.height ?? undefined,
            weight: performer.weight ?? undefined,
            measurements: performer.measurements ?? undefined,
            hairColor: performer.hairColor ?? undefined,
            eyeColor: performer.eyeColor ?? undefined,
            aliases: performer.aliases ?? undefined,
            externalIds: performer.externalIds,
          },
          {
            onSuccess: (result) => {
              if (!result.data) {
                toast.error('Failed to create performer')
                return
              }
              createSubscription.mutate(
                { type: 'performer', performerId: result.data.id, qualityProfileId },
                {
                  onSuccess: () => {
                    toast.success(`Subscribed to ${performer.name}!`)
                    setSubscribeTarget(null)
                  },
                  onError: (error) => {
                    if (error instanceof Error && error.message.includes('409')) {
                      toast.error('Already subscribed to this performer')
                    } else {
                      toast.error('Performer created but subscription failed')
                    }
                  },
                }
              )
            },
            onError: (error) => {
              if (error instanceof Error && error.message.includes('409')) {
                toast.error('Already subscribed to this performer')
              } else {
                toast.error('Failed to create performer')
              }
            },
          }
        )
      } else {
        const studio = unifiedData as UnifiedStudio
        createStudio.mutate(
          {
            name: studio.name,
            websiteUrl: studio.url ?? undefined,
            externalIds: studio.externalIds,
          },
          {
            onSuccess: (result) => {
              if (!result.data) {
                toast.error('Failed to create studio')
                return
              }
              createSubscription.mutate(
                { type: 'studio', studioId: result.data.id, qualityProfileId },
                {
                  onSuccess: () => {
                    toast.success(`Subscribed to ${studio.name}!`)
                    setSubscribeTarget(null)
                  },
                  onError: (error) => {
                    if (error instanceof Error && error.message.includes('409')) {
                      toast.error('Already subscribed to this studio')
                    } else {
                      toast.error('Studio created but subscription failed')
                    }
                  },
                }
              )
            },
            onError: (error) => {
              if (error instanceof Error && error.message.includes('409')) {
                toast.error('Already subscribed to this studio')
              } else {
                toast.error('Failed to create studio')
              }
            },
          }
        )
      }
    },
    [subscribeTarget, createPerformer, createStudio, createSubscription]
  )

  const isPending = createPerformer.isPending || createStudio.isPending || createSubscription.isPending

  return (
    <div className="p-6 space-y-6">
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search performers or studios..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Provider:</span>
          <div className="flex gap-1">
            <Button
              variant={provider === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setProvider('all')}
            >
              All
            </Button>
            <Button
              variant={provider === 'tpdb' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setProvider('tpdb')}
            >
              TPDB
            </Button>
            <Button
              variant={provider === 'stashdb' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setProvider('stashdb')}
            >
              StashDB
            </Button>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v: string) => setActiveTab(v as typeof activeTab)}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="performers">Performers</TabsTrigger>
          <TabsTrigger value="studios">Studios</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-4">
          {!hasSearchQuery ? (
            <div className="text-center py-12">
              <Globe className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Enter a search term to find performers and studios</p>
            </div>
          ) : isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="rounded-xl overflow-hidden">
                  <Skeleton className="aspect-[3/4]" />
                  <div className="p-3 pt-1.5"><Skeleton className="h-4 w-24" /></div>
                </div>
              ))}
            </div>
          ) : !hasResults ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No results found</p>
            </div>
          ) : (
            <div className="space-y-8">
              {tpdbPerformers.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <Star className="h-5 w-5" />
                    Performers
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                    {tpdbPerformers.map((performer) => (
                      <TPDBPerformerCard
                        key={`${performer.provider}-${performer.externalIds.tpdb || performer.externalIds.stashdb}`}
                        performer={performer}
                        onClick={(p) => handleCardClick('performer', p)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {tpdbStudios.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <Building2 className="h-5 w-5" />
                    Studios
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {tpdbStudios.map((studio) => (
                      <TPDBStudioCard
                        key={`${studio.provider}-${studio.externalIds.tpdb || studio.externalIds.stashdb}`}
                        studio={studio}
                        onClick={(s) => handleCardClick('studio', s)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="performers" className="mt-4">
          {!hasSearchQuery ? (
            <div className="text-center py-12">
              <Star className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Enter a search term to find performers</p>
            </div>
          ) : tpdbPerformersLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="rounded-xl overflow-hidden">
                  <Skeleton className="aspect-[3/4]" />
                  <div className="p-3 pt-1.5"><Skeleton className="h-4 w-24" /></div>
                </div>
              ))}
            </div>
          ) : tpdbPerformers.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {tpdbPerformers.map((performer) => (
                <TPDBPerformerCard
                  key={`${performer.provider}-${performer.externalIds.tpdb || performer.externalIds.stashdb}`}
                  performer={performer}
                  onClick={(p) => handleCardClick('performer', p)}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No performers found</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="studios" className="mt-4">
          {!hasSearchQuery ? (
            <div className="text-center py-12">
              <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Enter a search term to find studios</p>
            </div>
          ) : tpdbStudiosLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="rounded-xl overflow-hidden">
                  <Skeleton className="aspect-[2/1]" />
                  <div className="p-3 pt-1.5"><Skeleton className="h-4 w-24" /></div>
                </div>
              ))}
            </div>
          ) : tpdbStudios.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {tpdbStudios.map((studio) => (
                <TPDBStudioCard
                  key={`${studio.provider}-${studio.externalIds.tpdb || studio.externalIds.stashdb}`}
                  studio={studio}
                  onClick={(s) => handleCardClick('studio', s)}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No studios found</p>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <SubscribeDialog
        open={subscribeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setSubscribeTarget(null)
        }}
        type={subscribeTarget?.type ?? 'performer'}
        target={subscribeTarget?.displayData ?? { name: '' }}
        onSubscribe={handleConfirmSubscribe}
        isPending={isPending}
      />
    </div>
  )
}
