'use client'
import { useState, useEffect } from 'react'
import Image from 'next/image'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useQualityProfiles } from '@/hooks/use-settings'
import { Star, User, Building2, Info, ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SubscribeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  type: 'performer' | 'studio'
  target: {
    name: string
    image?: string | null
    // Generic performer metadata (adapter-agnostic)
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
    // Studio metadata
    url?: string | null
    description?: string | null
  }
  onSubscribe: (data: { qualityProfileId?: number }) => void
  isPending: boolean
}

function formatBirthDate(birthDate: string | null | undefined): string | null {
  if (!birthDate) return null
  const date = new Date(birthDate)
  if (isNaN(date.getTime())) return null
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

function calculateAge(birthDate: string | null | undefined): number | null {
  if (!birthDate) return null
  const date = new Date(birthDate)
  if (isNaN(date.getTime())) return null
  const today = new Date()
  let age = today.getFullYear() - date.getFullYear()
  const monthDiff = today.getMonth() - date.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate())) {
    age--
  }
  return age
}

function MetadataChip({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null
  return (
    <div className="flex flex-col">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm">{value}</span>
    </div>
  )
}

export function SubscribeDialog({
  open,
  onOpenChange,
  type,
  target,
  onSubscribe,
  isPending,
}: SubscribeDialogProps): JSX.Element {
  const [selectedQualityProfileId, setSelectedQualityProfileId] = useState<string>('')
  const [initialized, setInitialized] = useState(false)
  const { data: qualityProfiles } = useQualityProfiles()

  const qualityProfilesList = qualityProfiles?.data ?? []
  const defaultProfile = qualityProfilesList.find(p => p.isDefault)

  // Auto-select default profile only once on initial load
  useEffect(() => {
    if (!initialized && qualityProfilesList.length > 0) {
      if (defaultProfile) {
        setSelectedQualityProfileId(String(defaultProfile.id))
      }
      setInitialized(true)
    }
  }, [qualityProfilesList, defaultProfile, initialized])

  const handleSubscribe = (): void => {
    const profileId = selectedQualityProfileId === '' ? undefined : Number(selectedQualityProfileId)
    onSubscribe({ qualityProfileId: profileId })
  }

  const handleOpenChange = (newOpen: boolean): void => {
    if (!newOpen) {
      setSelectedQualityProfileId('')
      setInitialized(false)
    }
    onOpenChange(newOpen)
  }

  const hasImage = !!target.image
  const showTwoColumns = type === 'performer' && hasImage

  const birthDateFormatted = formatBirthDate(target.birthDate)
  const age = calculateAge(target.birthDate)
  const birthDateDisplay = birthDateFormatted
    ? age ? `${birthDateFormatted} (${age})` : birthDateFormatted
    : null

  const hasQualityProfiles = qualityProfilesList.length > 0

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader className="pb-2">
          <DialogTitle className="flex items-center gap-3">
            <div
              className={cn(
                'w-14 h-14 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0',
                type === 'performer'
                  ? 'bg-blue-500/10 border border-blue-500/30'
                  : 'bg-purple-500/10 border border-purple-500/30'
              )}
            >
              {type === 'performer' ? (
                target.image ? (
                  <Image
                    src={target.image}
                    alt={target.name}
                    width={56}
                    height={56}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xl font-bold text-primary">
                    {target.name.charAt(0).toUpperCase()}
                  </span>
                )
              ) : (
                <Building2 className="h-6 w-6 text-purple-500" />
              )}
            </div>
            <div className="flex flex-col items-start gap-1.5">
              <span className="text-lg font-semibold">{target.name}</span>
              <Badge
                variant="outline"
                className={cn(
                  'text-[10px] px-2 py-0',
                  type === 'performer'
                    ? 'text-blue-400 border-blue-500/30 bg-blue-500/10'
                    : 'text-purple-400 border-purple-500/30 bg-purple-500/10'
                )}
              >
                {type === 'performer' ? (
                  <span className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    Performer
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    <Building2 className="h-3 w-3" />
                    Studio
                  </span>
                )}
              </Badge>
            </div>
          </DialogTitle>
          <DialogDescription className="sr-only">
            Subscribe to {target.name} with optional quality profile
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {type === 'performer' ? (
            <div className={cn('flex gap-4', !showTwoColumns && 'flex-col')}>
              {/* Left column: poster image */}
              {showTwoColumns && (
                <div className="flex-shrink-0">
                  <div className="w-full max-w-[140px] aspect-[3/4] relative rounded-lg overflow-hidden bg-muted">
                    <Image
                      src={target.image!}
                      alt={target.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                </div>
              )}

              {/* Right column: metadata */}
              <div className="flex-1 min-w-0 space-y-3">
                {/* Bio */}
                {target.bio ? (
                  <p className="text-sm text-muted-foreground line-clamp-3">{target.bio}</p>
                ) : (
                  <p className="text-sm text-muted-foreground/60 italic">No additional information available</p>
                )}

                <div className="border-t border-border" />

                {/* Metadata grid */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                  {birthDateDisplay && (
                    <MetadataChip label="Birth Date" value={birthDateDisplay} />
                  )}
                  {target.nationality && (
                    <MetadataChip label="Nationality" value={target.nationality} />
                  )}
                  {target.gender && (
                    <MetadataChip label="Gender" value={target.gender} />
                  )}
                  {target.ethnicity && (
                    <MetadataChip label="Ethnicity" value={target.ethnicity} />
                  )}
                  {target.height && (
                    <MetadataChip
                      label="Height"
                      value={String(target.height).includes('cm') ? String(target.height) : `${target.height} cm`}
                    />
                  )}
                  {target.weight && (
                    <MetadataChip
                      label="Weight"
                      value={String(target.weight).includes('kg') ? String(target.weight) : `${target.weight} kg`}
                    />
                  )}
                  {target.measurements && (
                    <MetadataChip label="Measurements" value={target.measurements} />
                  )}
                  {target.eyeColor && (
                    <MetadataChip label="Eye Color" value={target.eyeColor} />
                  )}
                  {target.hairColor && (
                    <MetadataChip label="Hair Color" value={target.hairColor} />
                  )}
                  {target.careerStart && (
                    <MetadataChip label="Career Start" value={String(target.careerStart)} />
                  )}
                </div>

                {/* Aliases */}
                {target.aliases && target.aliases.length > 0 && (
                  <div className="pt-1">
                    <span className="text-xs text-muted-foreground">a.k.a. </span>
                    <span className="text-sm">{target.aliases.join(', ')}</span>
                  </div>
                )}

                {/* What happens info section */}
                <div className="border border-border rounded-lg p-3 bg-muted/30">
                  <div className="flex items-start gap-2">
                    <Info className="h-4 w-4 text-blue-400 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Eros will automatically search for and download new scenes featuring this performer.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Studio layout */
            <div className="space-y-4">
              {target.description ? (
                <p className="text-sm text-muted-foreground line-clamp-3">{target.description}</p>
              ) : (
                <p className="text-sm text-muted-foreground/60 italic">No additional information available</p>
              )}

              {target.url && (
                <a
                  href={target.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 p-3 border border-border rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors group"
                >
                  <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  <span className="text-sm text-primary truncate">{target.url}</span>
                </a>
              )}

              {/* What happens info section */}
              <div className="border border-border rounded-lg p-3 bg-muted/30">
                <div className="flex items-start gap-2">
                  <Info className="h-4 w-4 text-purple-400 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Eros will automatically search for and download new releases from this studio.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="border-t border-border" />

          {/* Quality Profile Selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <Star className="h-4 w-4" />
              Quality Profile
            </label>
            <Select
              value={selectedQualityProfileId}
              onValueChange={setSelectedQualityProfileId}
              disabled={isPending || !hasQualityProfiles}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select quality profile" />
              </SelectTrigger>
              <SelectContent>
                {hasQualityProfiles ? (
                  qualityProfilesList.map((profile) => (
                    <SelectItem key={profile.id} value={String(profile.id)}>
                      {profile.name}
                    </SelectItem>
                  ))
                ) : (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    No profiles available
                  </div>
                )}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            variant={type === 'studio' ? 'secondary' : 'default'}
            onClick={handleSubscribe}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <span className="mr-2 h-4 w-4 animate-spin">⟳</span>
                Subscribing...
              </>
            ) : (
              <>
                <Star className="mr-2 h-4 w-4" />
                Subscribe
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
