'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {
  useSubscription,
  useUpdateSubscription,
  usePauseSubscription,
  useResumeSubscription,
  useSubscriptionScenes,
  useSubscriptionBlacklist,
} from '@/hooks/use-subscriptions'
import { useRemoveFromBlacklist } from '@/hooks/use-torrent-blacklist'
import { useQualityProfiles } from '@/hooks/use-settings'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  ArrowLeft,
  Pause,
  Play,
  Film,
  Save,
  Building2,
  User,
  ShieldOff,
  Trash,
  ChevronDown,
  ChevronUp,
  Calendar,
  Flag,
  Globe,
  Check,
  X,
  Clock,
  Download,
  RefreshCw,
  HardDrive,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import type { Scene, TorrentBlacklistItem } from '@repo/shared-types'

type SceneWithRelations = Scene & {
  performers: { id: number; name: string; imageUrl: string | null }[]
  studios: { id: number; name: string; logoUrl: string | null }[]
  downloadStatus: string | null
  downloadProgress: number | null
  fileSize: number | null
  fileName: string | null
}

function cleanSceneTitle(title: string): string {
  let t = title
  // Remove file extensions
  t = t.replace(/\.(mkv|mp4|avi|wmv|mov)$/i, '')
  // Remove bracketed tags: [1080p], [AV1], [xC], [XC], [xFans], [SDxxx], etc.
  t = t.replace(/\[([^\]]*)\]/g, '')
  // Remove parenthesized resolution/year: (2026), (2025)
  t = t.replace(/\(\d{4}\)/g, '')
  // Remove resolution tags
  t = t.replace(/\b(2160p|1080p|720p|480p)\b/gi, '')
  // Remove codec tags
  t = t.replace(/\b(AV1|HEVC|H264|H265|x264|x265|XVID)\b/gi, '')
  // Remove source/format tags
  t = t.replace(/\b(MP4|MKV|P2P|XXX|WRB|KTR|N1C|BTM|VERTICAL)\b/gi, '')
  // Remove release group suffixes like -XC, -WRB
  t = t.replace(/[- ](XC|WRB|KTR|N1C|BTM|XLeech)$/gim, '')
  // Remove "rq" suffix (common in torrent names)
  t = t.replace(/\brq\b/gi, '')
  // Remove "Aka [Name]" patterns (e.g., "Aka Jade Hutchison")
  t = t.replace(/\bAka\s+\w+(\s+\w+)*/gi, '')
  // Remove site date prefixes: "OnlyFans 25 07 19", "ManyVids 2024 03 15"
  t = t.replace(/\b(?:OnlyFans|ManyVids|Clips4Sale|JustForFans)\s+\d{2,4}\s+\d{2}\s+\d{2,4}\b/gi, '')
  // Remove camelCase/PascalCase site usernames (e.g., JadeHubX)
  t = t.replace(/\b[A-Z][a-z]+[A-Z][a-zA-Z]*\b/g, '')
  // Remove extra spaces
  t = t.replace(/\s+/g, ' ').trim()
  // Remove leading/trailing dashes and dots
  t = t.replace(/^[-.\s]+|[-.\s]+$/g, '')
  return t
}

function formatSize(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024)
  if (gb >= 1) return `${gb.toFixed(1)} GB`
  const mb = bytes / (1024 * 1024)
  return `${mb.toFixed(0)} MB`
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function getDownloadBadge(status: string | null): { label: string; color: string; icon: typeof Check } {
  switch (status) {
    case 'completed':
      return { label: 'Downloaded', color: 'bg-green-600', icon: Check }
    case 'downloading':
      return { label: 'Downloading', color: 'bg-yellow-600', icon: RefreshCw }
    case 'queued':
      return { label: 'Queued', color: 'bg-blue-600', icon: Clock }
    case 'failed':
      return { label: 'Failed', color: 'bg-red-600', icon: X }
    default:
      return { label: 'Not downloaded', color: 'bg-gray-600', icon: Download }
  }
}

function calculateAge(birthDate: string | null): number | null {
  if (!birthDate) return null
  const birth = new Date(birthDate)
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const monthDiff = today.getMonth() - birth.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--
  }
  return age
}

function SceneCard({ scene }: { scene: SceneWithRelations }): JSX.Element {
  const downloadBadge = getDownloadBadge(scene.downloadStatus)

  return (
    <Link href={`/scenes/${scene.id}`} className="block" aria-label={scene.title ?? 'Untitled'}>
      <Card className="overflow-hidden h-full hover:ring-2 hover:ring-primary/50 transition-shadow">
        <div className="aspect-[2/3] relative bg-muted">
          {scene.coverUrl ? (
            <img
              src={scene.coverUrl}
              alt={scene.title ?? ''}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <Film className="h-8 w-8 text-muted-foreground" />
            </div>
          )}
          {/* Download status badge */}
          <div className="absolute bottom-2 right-2 z-10">
            <Badge className={cn('text-xs flex items-center gap-1', downloadBadge.color)}>
              <downloadBadge.icon className="h-3 w-3" />
              {downloadBadge.label}
            </Badge>
          </div>
        </div>
        <CardHeader className="p-3 space-y-1">
          <CardTitle className="text-sm line-clamp-2">{cleanSceneTitle(scene.title ?? 'Untitled')}</CardTitle>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {scene.date && <span>{scene.date}</span>}
          </div>
          {scene.performers && scene.performers.length > 0 && (
            <CardDescription className="text-xs text-muted-foreground line-clamp-1">
              {scene.performers.map((p) => p.name).join(', ')}
            </CardDescription>
          )}
          {scene.studios && scene.studios.length > 0 && (
            <p className="text-xs text-muted-foreground/70 truncate">
              {scene.studios.map(s => s.name).join(', ')}
            </p>
          )}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {scene.duration && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatDuration(scene.duration)}
              </span>
            )}
            {scene.fileSize && (
              <span className="flex items-center gap-1">
                <HardDrive className="h-3 w-3" />
                {formatSize(scene.fileSize)}
              </span>
            )}
          </div>
        </CardHeader>
      </Card>
    </Link>
  )
}

function BlacklistCard({
  item,
  onUnblacklist,
}: {
  item: TorrentBlacklistItem
  onUnblacklist: (id: number) => void
}): JSX.Element {
  return (
    <Card className="overflow-hidden opacity-60 grayscale relative">
      <div className="absolute top-2 right-2 z-10">
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 bg-background/80 hover:bg-background"
          onClick={(e) => {
            e.preventDefault()
            onUnblacklist(item.id)
          }}
        >
          <Trash className="h-3 w-3" />
        </Button>
      </div>
      <div className="absolute inset-0 bg-gradient-to-br from-transparent via-muted/30 to-muted/50 pointer-events-none" />
      <div className="absolute top-2 left-2 z-10">
        <Badge variant="outline" className="bg-background/80 text-xs">
          <ShieldOff className="h-3 w-3 mr-1" />
          Blacklisted
        </Badge>
      </div>
      <div className="aspect-[2/3] relative bg-muted flex items-center justify-center">
        <Film className="h-8 w-8 text-muted-foreground" />
      </div>
      <CardHeader className="p-3 space-y-1">
        <CardTitle className="text-sm line-clamp-2">{item.torrentName}</CardTitle>
        <CardDescription className="text-xs font-mono truncate">
          {item.infoHash.slice(0, 16)}...
        </CardDescription>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {item.reason && <span className="truncate max-w-[120px]">{item.reason}</span>}
          {item.createdAt && (
            <span>{new Date(item.createdAt).toLocaleDateString()}</span>
          )}
        </div>
      </CardHeader>
    </Card>
  )
}

export function SubscriptionDetailView({
  subscriptionId,
}: {
  subscriptionId: number
}): JSX.Element {
  const [selectedQualityProfileId, setSelectedQualityProfileId] = useState<string>('')
  const [hasQualityChanged, setHasQualityChanged] = useState(false)
  const [blacklistOpen, setBlacklistOpen] = useState(true)
  const [studioFilter, setStudioFilter] = useState<string | null>(null)

  const { data: subscription, isLoading } = useSubscription(subscriptionId)
  const updateSubscription = useUpdateSubscription(subscriptionId)
  const pauseSubscription = usePauseSubscription(subscriptionId)
  const resumeSubscription = useResumeSubscription(subscriptionId)
  const { data: qualityProfiles } = useQualityProfiles()
  const { data: scenesData } = useSubscriptionScenes(subscriptionId)
  const { data: blacklistData } = useSubscriptionBlacklist(subscriptionId)
  const removeFromBlacklist = useRemoveFromBlacklist()

  const sub = subscription?.data
  const isActive = sub?.status === 'active'
  const isPerformer = sub?.type === 'performer'

  useEffect(() => {
    if (sub?.qualityProfileId != null) {
      setSelectedQualityProfileId(String(sub.qualityProfileId))
    } else {
      setSelectedQualityProfileId('')
    }
    setHasQualityChanged(false)
  }, [sub?.qualityProfileId])

  const handleQualityChange = (value: string) => {
    setSelectedQualityProfileId(value)
    const profileId = value === '' ? undefined : Number(value)
    setHasQualityChanged(profileId !== sub?.qualityProfileId)
  }

  const handleSaveSettings = () => {
    const profileId = selectedQualityProfileId === ''
      ? undefined
      : Number(selectedQualityProfileId)
    if (profileId !== undefined) {
      updateSubscription.mutate(
        { qualityProfileId: profileId },
        {
          onSuccess: () => {
            toast.success('Settings updated')
            setHasQualityChanged(false)
          },
          onError: () => {
            toast.error('Failed to update settings')
          },
        }
      )
    } else {
      updateSubscription.mutate(
        { qualityProfileId: undefined },
        {
          onSuccess: () => {
            toast.success('Settings updated')
            setHasQualityChanged(false)
          },
          onError: () => {
            toast.error('Failed to update settings')
          },
        }
      )
    }
  }

  const handleUnblacklist = (id: number) => {
    removeFromBlacklist.mutate(id, {
      onSuccess: () => {
        toast.success('Removed from blacklist')
      },
      onError: () => {
        toast.error('Failed to remove from blacklist')
      },
    })
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!sub) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">Subscription not found</p>
        <Button variant="link" asChild className="mt-4">
          <Link href="/subscriptions">Back to subscriptions</Link>
        </Button>
      </div>
    )
  }

  const scenes = scenesData?.data ?? []
  const blacklistItems = blacklistData?.data ?? []

  const filteredScenes = studioFilter
    ? scenes.filter(s => s.studios?.some(st => st.name === studioFilter))
    : scenes

  const performer = sub.performer
  const studio = sub.studio

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Section 1: Compact Header */}
      <div className="flex items-start gap-4">
        <Button variant="ghost" size="icon" asChild className="shrink-0 mt-1">
          <Link href="/subscriptions">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>

        {/* Poster/Logo */}
        {isPerformer && performer?.imageUrl && (
          <div className="relative aspect-[3/4] max-w-[80px] w-full hidden md:block shrink-0">
            <Image
              src={performer.imageUrl}
              alt={performer.name}
              fill
              className="object-cover rounded-md"
            />
          </div>
        )}
        {!isPerformer && studio?.logoUrl && (
          <div className="relative aspect-square max-w-[80px] w-full hidden md:block shrink-0">
            <Image
              src={studio.logoUrl}
              alt={studio.name}
              fill
              className="object-contain"
            />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight">
              {isPerformer ? performer?.name : studio?.name}
            </h1>
            <Badge
              variant={isPerformer ? 'default' : 'secondary'}
              className={cn(
                'text-xs',
                isPerformer ? 'bg-blue-600 hover:bg-blue-700' : 'bg-purple-600 hover:bg-purple-700'
              )}
            >
              {isPerformer ? <User className="h-3 w-3 mr-1" /> : <Building2 className="h-3 w-3 mr-1" />}
              {sub.type}
            </Badge>
            <Badge variant={isActive ? 'default' : 'outline'} className="text-xs">
              {sub.status}
            </Badge>
          </div>

          {/* Metadata chips */}
          <div className="mt-2 flex items-center gap-3 text-sm text-muted-foreground flex-wrap">
            {isPerformer && performer && (
              <>
                {performer.nationality && (
                  <span className="flex items-center gap-1">
                    <Flag className="h-3.5 w-3.5" />
                    {performer.nationality}
                  </span>
                )}
                {performer.birthDate && (
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {new Date(performer.birthDate).toLocaleDateString()}
                    {calculateAge(performer.birthDate) !== null && (
                      <span className="ml-1">({calculateAge(performer.birthDate)}y)</span>
                    )}
                  </span>
                )}
                {performer.aliases && performer.aliases.length > 0 && (
                  <span className="text-xs">aka: {performer.aliases.join(', ')}</span>
                )}
              </>
            )}
            {!isPerformer && studio && (
              <>
                {studio.websiteUrl && (
                  <a
                    href={studio.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 hover:text-foreground transition-colors"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span className="truncate text-xs">{studio.websiteUrl}</span>
                  </a>
                )}
                {studio.aliases && studio.aliases.length > 0 && (
                  <span className="text-xs">aka: {studio.aliases.join(', ')}</span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Quality Profile */}
        <div className="shrink-0 flex items-center gap-2">
          <Label htmlFor="quality-profile" className="text-sm shrink-0">
            Quality
          </Label>
          <Select
            value={selectedQualityProfileId || undefined}
            onValueChange={handleQualityChange}
          >
            <SelectTrigger id="quality-profile" className="w-40">
              <SelectValue placeholder="Select profile" />
            </SelectTrigger>
            <SelectContent>
              {qualityProfiles?.data?.map((profile) => (
                <SelectItem key={profile.id} value={String(profile.id)}>
                  {profile.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasQualityChanged && (
            <Button size="sm" onClick={handleSaveSettings} disabled={updateSubscription.isPending}>
              {updateSubscription.isPending && <Save className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save
            </Button>
          )}
        </div>

        {/* Pause/Resume */}
        <div className="shrink-0">
          {isActive ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => pauseSubscription.mutate()}
              disabled={pauseSubscription.isPending}
            >
              <Pause className="mr-1.5 h-3.5 w-3.5" />
              Pause
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => resumeSubscription.mutate()}
              disabled={resumeSubscription.isPending}
            >
              <Play className="mr-1.5 h-3.5 w-3.5" />
              Resume
            </Button>
          )}
        </div>
      </div>

      {/* Section 2: Scene Grid */}
      <div>
        <h2 className="text-lg font-semibold mb-4">Scenes</h2>
        {/* Studio filter */}
        {scenes.length > 0 && (() => {
          const studioList = Array.from(new Set(scenes.flatMap(s => (s as SceneWithRelations).studios?.map(st => st.name) ?? [])))
          return studioList.length > 1 ? (
            <div className="flex items-center gap-2 mb-3">
              <span className="text-sm text-muted-foreground">Studio:</span>
              <Select value={studioFilter ?? 'all'} onValueChange={(v) => setStudioFilter(v === 'all' ? null : v)}>
                <SelectTrigger className="w-[200px] h-8">
                  <SelectValue placeholder="All Studios" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Studios</SelectItem>
                  {studioList.sort().map(name => (
                    <SelectItem key={name} value={name}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null
        })()}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filteredScenes.map((scene) => (
            <SceneCard key={scene.id} scene={scene as SceneWithRelations} />
          ))}
          {filteredScenes.length === 0 && (
            <div className="col-span-full text-center text-muted-foreground py-12">
              <Film className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No scenes found</p>
            </div>
          )}
        </div>
      </div>

      {/* Section 3: Blacklisted (collapsible) */}
      {blacklistItems.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setBlacklistOpen(!blacklistOpen)}
            className="flex items-center gap-2 w-full text-left mb-4 group"
          >
            <h2 className="text-lg font-semibold">Blacklisted ({blacklistItems.length})</h2>
            <span className="text-muted-foreground group-hover:text-foreground transition-colors">
              {blacklistOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </span>
          </button>

          {blacklistOpen && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {blacklistItems.map((item) => (
                <BlacklistCard key={item.id} item={item} onUnblacklist={handleUnblacklist} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
