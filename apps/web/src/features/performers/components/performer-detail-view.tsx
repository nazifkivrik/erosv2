'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePerformer } from '@/hooks/use-performers'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  ArrowLeft,
  User,
  Calendar,
  Flag,
  ExternalLink,
  Hash,
  Film,
  Globe,
} from 'lucide-react'
import type { Performer } from '@repo/shared-types'

type PerformerWithRelations = Performer & {
  scenes: { id: number; title: string; slug: string; coverUrl: string | null; date: string | null }[]
}

interface PerformerDetailViewProps {
  performerId: number
}

function calculateAge(birthDate: string | null): string | null {
  if (!birthDate) return null
  const birth = new Date(birthDate)
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const monthDiff = today.getMonth() - birth.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--
  }
  return age > 0 ? String(age) : null
}

function getCountryFlag(nationality: string | null): string | null {
  if (!nationality) return null
  // Country code mapping for common nationalities
  const countryCodes: Record<string, string> = {
    american: 'US',
    british: 'GB',
    canadian: 'CA',
    australian: 'AU',
    german: 'DE',
    french: 'FR',
    italian: 'IT',
    spanish: 'ES',
    japanese: 'JP',
    korean: 'KR',
    chinese: 'CN',
    brazilian: 'BR',
    russian: 'RU',
    mexican: 'MX',
    dutch: 'NL',
    swedish: 'SE',
    norwegian: 'NO',
    danish: 'DK',
    finnish: 'FI',
    polish: 'PL',
    czech: 'CZ',
    hungarian: 'HU',
    romanian: 'RO',
    bulgarian: 'BG',
    greek: 'GR',
    turkish: 'TR',
    thai: 'TH',
    vietnamese: 'VN',
    indian: 'IN',
    other: 'XX',
  }
  const code = countryCodes[nationality.toLowerCase()] || 'XX'
  if (code === 'XX') return null
  // Return flag emoji
  const codePoints = code.split('').map(char => 127397 + char.charCodeAt(0))
  return String.fromCodePoint(...codePoints)
}

export function PerformerDetailView({ performerId }: PerformerDetailViewProps): JSX.Element {
  const { data, isLoading, isError } = usePerformer(performerId)

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-5xl mx-auto">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-80 w-full" />
          <div className="md:col-span-2 space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    )
  }

  if (isError || !data?.data) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">Performer not found</p>
          <Button variant="link" asChild className="mt-4">
            <Link href="/search">Back to Search</Link>
          </Button>
      </div>
    )
  }

  const performer = data.data as PerformerWithRelations

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Button variant="ghost" size="icon" asChild className="shrink-0 mt-1">
          <Link href="/search">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight">
              {performer.name || 'Unknown Performer'}
            </h1>
            <Badge
              variant={performer.isActive ? 'default' : 'secondary'}
              className="text-xs"
            >
              {performer.isActive ? 'Active' : 'Inactive'}
            </Badge>
          </div>

          {/* Metadata chips */}
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            {performer.nationality ? (
              <div className="flex items-center gap-1.5">
                {getCountryFlag(performer.nationality) && (
                  <span className="text-base">{getCountryFlag(performer.nationality)}</span>
                )}
                <Flag className="h-4 w-4" />
                <span className="capitalize">{performer.nationality}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Flag className="h-4 w-4" />
                <span className="text-muted-foreground/60">No nationality information</span>
              </div>
            )}
            {performer.birthDate ? (
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                <span>{performer.birthDate}</span>
                {calculateAge(performer.birthDate) && (
                  <span className="text-muted-foreground/70">
                    ({calculateAge(performer.birthDate)} years old)
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                <span className="text-muted-foreground/60">No birth date</span>
              </div>
            )}
            {performer.gender && (
              <div className="flex items-center gap-1.5">
                <User className="h-4 w-4" />
                <span className="capitalize">{performer.gender}</span>
              </div>
            )}
            {performer.ethnicity && (
              <div className="flex items-center gap-1.5">
                <Globe className="h-4 w-4" />
                <span>{performer.ethnicity}</span>
              </div>
            )}
          </div>

          {/* External IDs */}
          {performer.externalIds && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {performer.externalIds.tpdb && (
                <a
                  href={`https://metadataapi.net/performer/${performer.externalIds.tpdb}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Hash className="h-3.5 w-3.5" />
                  <span>TPDB</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {performer.externalIds.stashdb && (
                <a
                  href={`https://stashdb.org/performers/${performer.externalIds.stashdb}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Hash className="h-3.5 w-3.5" />
                  <span>StashDB</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Portrait Image */}
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="aspect-[3/4] relative bg-muted">
              {performer.imageUrl ? (
                <Image
                  src={performer.imageUrl}
                  alt={performer.name ?? ''}
                  fill
                  className="object-cover"
                />
              ) : (
                <div className="flex items-center justify-center h-full">
                  <User className="h-12 w-12 text-muted-foreground" />
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right Column: Details */}
        <div className="md:col-span-2 space-y-4">
          {/* Aliases */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Aliases</CardTitle>
            </CardHeader>
            <CardContent>
              {performer.aliases && performer.aliases.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {performer.aliases.map((alias, idx) => (
                    <Badge key={idx} variant="outline" className="text-xs">
                      {alias}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground/60">No aliases available</p>
              )}
            </CardContent>
          </Card>

          {/* Bio */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Bio</CardTitle>
            </CardHeader>
            <CardContent>
              {performer.bio ? (
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {performer.bio}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground/60">No bio available</p>
              )}
            </CardContent>
          </Card>

          {/* Physical Details */}
          {(performer.height || performer.weight || performer.measurements || performer.hairColor || performer.eyeColor) && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Physical Details</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {performer.height && (
                    <div>
                      <span className="text-muted-foreground">Height:</span>{' '}
                      <span>{String(performer.height).includes('cm') ? performer.height : `${performer.height} cm`}</span>
                    </div>
                  )}
                  {performer.weight && (
                    <div>
                      <span className="text-muted-foreground">Weight:</span>{' '}
                      <span>{String(performer.weight).includes('kg') ? performer.weight : `${performer.weight} kg`}</span>
                    </div>
                  )}
                  {performer.measurements && (
                    <div>
                      <span className="text-muted-foreground">Measurements:</span>{' '}
                      <span>{performer.measurements}</span>
                    </div>
                  )}
                  {performer.hairColor && (
                    <div>
                      <span className="text-muted-foreground">Hair:</span>{' '}
                      <span>{performer.hairColor}</span>
                    </div>
                  )}
                  {performer.eyeColor && (
                    <div>
                      <span className="text-muted-foreground">Eyes:</span>{' '}
                      <span>{performer.eyeColor}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Related Scenes */}
          {performer.scenes && performer.scenes.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Film className="h-4 w-4" />
                  Scenes ({performer.scenes.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {performer.scenes.map((scene) => (
                    <Link
                      key={scene.id}
                      href={`/scenes/${scene.id}`}
                      className="group"
                    >
                      <div className="aspect-[3/4] relative bg-muted rounded-md overflow-hidden">
                        {scene.coverUrl ? (
                          <Image
                            src={scene.coverUrl}
                            alt={scene.title ?? ''}
                            fill
                            className="object-cover transition-transform group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex items-center justify-center h-full">
                            <Film className="h-8 w-8 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="mt-2 space-y-1">
                        <p className="text-sm font-medium line-clamp-2 group-hover:text-primary transition-colors">
                          {scene.title || 'Untitled Scene'}
                        </p>
                        {scene.date && (
                          <p className="text-xs text-muted-foreground">
                            {scene.date}
                          </p>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Back Button */}
      <div className="pt-4 border-t">
        <Button variant="outline" asChild>
          <Link href="/search">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Search
          </Link>
        </Button>
      </div>
    </div>
  )
}