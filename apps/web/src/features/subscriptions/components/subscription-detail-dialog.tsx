'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useSubscription, usePauseSubscription, useResumeSubscription, useDeleteSubscription, useUpdateSubscription } from '@/hooks/use-subscriptions'
import { useQualityProfiles } from '@/hooks/use-settings'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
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
  Pause,
  Play,
  Trash2,
  ExternalLink,
  Building2,
  User,
  Calendar,
  Clock,
  Settings,
  Cake,
  Globe,
  Link as LinkIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import Image from 'next/image'

interface SubscriptionDetailDialogProps {
  subscriptionId: number
  open: boolean
  onOpenChange: (open: boolean) => void
}

type PerformerDetail = {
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

type StudioDetail = {
  id: number
  name: string
  logoUrl: string | null
  description: string | null
  websiteUrl: string | null
  aliases: string[] | null
}

type SubscriptionDetail = {
  id: number
  type: string
  status: string
  lastSearchedAt: number | null
  createdAt: number | null
  performer?: PerformerDetail
  studio?: StudioDetail
  qualityProfile?: { id: number; name: string }
}

export function SubscriptionDetailDialog({
  subscriptionId,
  open,
  onOpenChange,
}: SubscriptionDetailDialogProps): JSX.Element {
  const [selectedQualityProfileId, setSelectedQualityProfileId] = useState<string>('')

  const { data: subscription, isLoading } = useSubscription(subscriptionId)
  const pauseSubscription = usePauseSubscription(subscriptionId)
  const resumeSubscription = useResumeSubscription(subscriptionId)
  const deleteSubscription = useDeleteSubscription(subscriptionId)
  const updateSubscription = useUpdateSubscription(subscriptionId)
  const { data: qualityProfiles } = useQualityProfiles()

  const sub = subscription?.data as SubscriptionDetail | undefined
  const isActive = sub?.status === 'active'
  const isPerformer = sub?.type === 'performer'

  useEffect(() => {
    if (sub?.qualityProfile?.id != null) {
      setSelectedQualityProfileId(String(sub.qualityProfile.id))
    }
  }, [sub?.qualityProfile?.id])

  const handlePause = (): void => {
    pauseSubscription.mutate(undefined, {
      onSuccess: () => {
        toast.success('Subscription paused')
      },
      onError: () => {
        toast.error('Failed to pause subscription')
      },
    })
  }

  const handleResume = (): void => {
    resumeSubscription.mutate(undefined, {
      onSuccess: () => {
        toast.success('Subscription resumed')
      },
      onError: () => {
        toast.error('Failed to resume subscription')
      },
    })
  }

  const handleDelete = (): void => {
    if (confirm('Are you sure you want to delete this subscription? This action cannot be undone.')) {
      deleteSubscription.mutate(undefined, {
        onSuccess: () => {
          toast.success('Subscription deleted')
          onOpenChange(false)
        },
        onError: () => {
          toast.error('Failed to delete subscription')
        },
      })
    }
  }

  const handleSaveSettings = (): void => {
    const profileId = selectedQualityProfileId === ''
      ? undefined
      : Number(selectedQualityProfileId)
    if (profileId !== undefined) {
      updateSubscription.mutate(
        { qualityProfileId: profileId },
        {
          onSuccess: () => {
            toast.success('Settings updated')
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
          },
          onError: () => {
            toast.error('Failed to update settings')
          },
        }
      )
    }
  }

  const isMutating = pauseSubscription.isPending || resumeSubscription.isPending || deleteSubscription.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center overflow-hidden">
              {isLoading ? (
                <div className="w-6 h-6 rounded-full bg-muted-foreground/20 animate-pulse" />
              ) : isPerformer ? (
                sub?.performer?.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={sub.performer.imageUrl}
                    alt={sub.performer.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="h-6 w-6 text-muted-foreground" />
                )
              ) : sub?.studio?.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sub.studio.logoUrl}
                  alt={sub.studio.name}
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <Building2 className="h-6 w-6 text-muted-foreground" />
              )}
            </div>
            <div>
              <span>
                {isLoading ? (
                  <span className="bg-muted animate-pulse rounded">Loading...</span>
                ) : isPerformer ? (
                  sub?.performer?.name
                ) : (
                  sub?.studio?.name
                )}
              </span>
              {!isLoading && sub && (
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant={isActive ? 'default' : 'secondary'} className="text-xs">
                    {sub.status}
                  </Badge>
                  <span className="text-xs text-muted-foreground capitalize flex items-center gap-1">
                    {isPerformer ? (
                      <>
                        <User className="h-3 w-3" />
                        Performer
                      </>
                    ) : (
                      <>
                        <Building2 className="h-3 w-3" />
                        Studio
                      </>
                    )}
                  </span>
                </div>
              )}
            </div>
          </DialogTitle>
          <DialogDescription className="sr-only">
            Subscription details and actions
          </DialogDescription>
        </DialogHeader>

        {/* Biographical Data */}
        {!isLoading && sub && (
          <div className="border-t border-b border-border py-3 space-y-2">
            {/* Performer Bio */}
            {isPerformer && sub.performer?.bio && (
              <p className="text-sm text-muted-foreground line-clamp-3">{sub.performer.bio}</p>
            )}

            {/* Performer Details */}
            {isPerformer && (
              <>
                {sub.performer?.birthDate && (
                  <div className="flex items-center gap-3 text-sm">
                    <Cake className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Born:</span>
                    <span>{formatBirthDate(sub.performer.birthDate)}</span>
                  </div>
                )}
                {sub.performer?.nationality && (
                  <div className="flex items-center gap-3 text-sm">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Nationality:</span>
                    <span>{getNationalityFlag(sub.performer.nationality)} {sub.performer.nationality}</span>
                  </div>
                )}
                {sub.performer?.gender && (
                  <div className="flex items-center gap-3 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Gender:</span>
                    <span>{sub.performer.gender}</span>
                  </div>
                )}
                {sub.performer?.ethnicity && (
                  <div className="flex items-center gap-3 text-sm">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Ethnicity:</span>
                    <span>{sub.performer.ethnicity}</span>
                  </div>
                )}
                {sub.performer?.height && (
                  <div className="flex items-center gap-3 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Height:</span>
                    <span>{String(sub.performer.height).includes('cm') ? sub.performer.height : `${sub.performer.height} cm`}</span>
                  </div>
                )}
                {sub.performer?.weight && (
                  <div className="flex items-center gap-3 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Weight:</span>
                    <span>{sub.performer.weight} kg</span>
                  </div>
                )}
                {sub.performer?.measurements && (
                  <div className="flex items-center gap-3 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Measurements:</span>
                    <span>{sub.performer.measurements}</span>
                  </div>
                )}
                {sub.performer?.hairColor && (
                  <div className="flex items-center gap-3 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Hair:</span>
                    <span>{sub.performer.hairColor}</span>
                  </div>
                )}
                {sub.performer?.eyeColor && (
                  <div className="flex items-center gap-3 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Eyes:</span>
                    <span>{sub.performer.eyeColor}</span>
                  </div>
                )}
                {sub.performer?.aliases && sub.performer.aliases.length > 0 && (
                  <div className="flex items-start gap-3 text-sm">
                    <span className="text-muted-foreground">aka:</span>
                    <span>{sub.performer.aliases.join(', ')}</span>
                  </div>
                )}
              </>
            )}

            {/* Studio Details */}
            {!isPerformer && sub.studio?.description && (
              <p className="text-sm text-muted-foreground line-clamp-3">{sub.studio.description}</p>
            )}
            {!isPerformer && (
              <>
                {sub.studio?.websiteUrl && (
                  <div className="flex items-center gap-3 text-sm">
                    <LinkIcon className="h-4 w-4 text-muted-foreground" />
                    <a
                      href={sub.studio.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {sub.studio.websiteUrl}
                    </a>
                  </div>
                )}
                {sub.studio?.aliases && sub.studio.aliases.length > 0 && (
                  <div className="flex items-start gap-3 text-sm">
                    <span className="text-muted-foreground">aka:</span>
                    <span>{sub.studio.aliases.join(', ')}</span>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <div className="space-y-4 py-4">
          {/* Last Searched */}
          <div className="flex items-center gap-3 text-sm">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Last searched:</span>
            <span>
              {isLoading ? (
                <span className="bg-muted animate-pulse rounded">Loading...</span>
              ) : sub?.lastSearchedAt ? (
                formatTimeAgo(sub.lastSearchedAt)
              ) : (
                'Never'
              )}
            </span>
          </div>

          {/* Created At */}
          {sub?.createdAt && (
            <div className="flex items-center gap-3 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Subscribed:</span>
              <span>{new Date(sub.createdAt).toLocaleDateString()}</span>
            </div>
          )}

          {/* Quality Profile Selector */}
          <div className="space-y-2">
            <Label htmlFor="quality-profile" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Quality Profile
            </Label>
            <Select
              value={selectedQualityProfileId || undefined}
              onValueChange={setSelectedQualityProfileId}
              disabled={isLoading || updateSubscription.isPending}
            >
              <SelectTrigger id="quality-profile">
                <SelectValue placeholder="Select quality profile" />
              </SelectTrigger>
              <SelectContent>
                {qualityProfiles?.data?.map((profile) => (
                  <SelectItem key={profile.id} value={String(profile.id)}>
                    {profile.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedQualityProfileId !== String(sub?.qualityProfile?.id ?? '') && (
              <Button
                size="sm"
                onClick={handleSaveSettings}
                disabled={updateSubscription.isPending}
                className="mt-2"
              >
                {updateSubscription.isPending && (
                  <span className="mr-2 h-4 w-4 animate-spin">⟳</span>
                )}
                Save Changes
              </Button>
            )}
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <div className="flex gap-2 flex-1">
            {isActive ? (
              <Button
                variant="outline"
                onClick={handlePause}
                disabled={isMutating}
                className="flex-1"
              >
                <Pause className="mr-2 h-4 w-4" />
                Pause
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={handleResume}
                disabled={isMutating}
                className="flex-1"
              >
                <Play className="mr-2 h-4 w-4" />
                Resume
              </Button>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              asChild
              className="flex-1"
            >
              <Link
                href={`/subscriptions/${subscriptionId}`}
                onClick={() => onOpenChange(false)}
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                Details
              </Link>
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isMutating}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function formatTimeAgo(timestamp: number): string {
  const now = Date.now()
  const diff = now - timestamp
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (days > 0) return `${days}d ago`
  if (hours > 0) return `${hours}h ago`
  if (minutes > 0) return `${minutes}m ago`
  return 'just now'
}

function formatBirthDate(birthDate: string): string {
  const date = new Date(birthDate)
  const formatted = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const age = Math.floor((Date.now() - date.getTime()) / (365.25 * 24 * 60 * 60 * 1000))
  return `${formatted} (age ${age})`
}

const NATIONALITY_FLAGS: Record<string, string> = {
  'Australian': '🇦🇺',
  'American': '🇺🇸',
  'British': '🇬🇧',
  'Canadian': '🇨🇦',
  'French': '🇫🇷',
  'German': '🇩🇪',
  'Italian': '🇮🇹',
  'Japanese': '🇯🇵',
  'Spanish': '🇪🇸',
  'Brazilian': '🇧🇷',
  'Czech': '🇨🇿',
  'Dutch': '🇳🇱',
  'Hungarian': '🇭🇺',
  'Polish': '🇵🇱',
  'Russian': '🇷🇺',
  'Swedish': '🇸🇪',
  'Swiss': '🇨🇭',
  'Other': '🌍',
}

function getNationalityFlag(nationality: string): string {
  return NATIONALITY_FLAGS[nationality] ?? '🌍'
}