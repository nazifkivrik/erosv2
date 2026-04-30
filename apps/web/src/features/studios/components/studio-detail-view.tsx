'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useStudio } from '@/hooks/use-studios'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  ArrowLeft,
  Building2,
  ExternalLink,
  Globe,
  Hash,
  Film,
} from 'lucide-react'

type StudioScene = {
  id: number
  title: string
  coverUrl: string | null
  date: string | null
}

type StudioWithRelations = {
  id: number
  name: string
  slug: string
  aliases: string[] | null
  description: string | null
  logoUrl: string | null
  websiteUrl: string | null
  externalIds: { tpdb?: string; stashdb?: string } | null
  isActive: boolean
  scenes: StudioScene[]
}

interface StudioDetailViewProps {
  studioId: number
}

function SceneCard({ scene }: { scene: StudioScene }): JSX.Element {
  return (
    <Link href={`/scenes/${scene.id}`}>
      <Card className="overflow-hidden hover:bg-muted/50 transition-colors cursor-pointer">
        <div className="aspect-video relative bg-muted">
          {scene.coverUrl ? (
            <Image
              src={scene.coverUrl}
              alt={scene.title ?? ''}
              fill
              className="object-cover"
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <Film className="h-8 w-8 text-muted-foreground" />
            </div>
          )}
        </div>
        <CardHeader className="p-3 space-y-1">
          <CardTitle className="text-sm line-clamp-2">{scene.title ?? 'Untitled'}</CardTitle>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {scene.date && <span>{scene.date}</span>}
          </div>
        </CardHeader>
      </Card>
    </Link>
  )
}

export function StudioDetailView({ studioId }: StudioDetailViewProps): JSX.Element {
  const { data, isLoading, isError } = useStudio(studioId)

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-5xl mx-auto">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-64 w-full" />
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
        <p className="text-muted-foreground">Studio not found</p>
        <Button variant="link" asChild className="mt-4">
          <Link href="/studios">Back to studios</Link>
        </Button>
      </div>
    )
  }

  const studio = data.data as unknown as StudioWithRelations

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Button variant="ghost" size="icon" asChild className="shrink-0 mt-1">
          <Link href="/studios">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight">{studio.name}</h1>
            <Badge variant={studio.isActive ? 'default' : 'outline'} className="text-xs">
              {studio.isActive ? 'Active' : 'Inactive'}
            </Badge>
          </div>

          {/* Website + Aliases */}
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            {studio.websiteUrl && (
              <a
                href={studio.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:text-foreground transition-colors"
              >
                <Globe className="h-4 w-4" />
                <span className="truncate max-w-[200px]">{studio.websiteUrl}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            )}
          </div>

          {/* Aliases */}
          {studio.aliases && studio.aliases.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">aka:</span>
              {studio.aliases.map((alias, idx) => (
                <Badge key={idx} variant="secondary" className="text-xs">
                  {alias}
                </Badge>
              ))}
            </div>
          )}

          {/* External IDs */}
          {studio.externalIds && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {studio.externalIds.tpdb && (
                <a
                  href={`https://metadataapi.net/studio/${studio.externalIds.tpdb}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Hash className="h-3.5 w-3.5" />
                  <span>TPDB</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {studio.externalIds.stashdb && (
                <a
                  href={`https://stashdb.org/studios/${studio.externalIds.stashdb}`}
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

        {/* Logo */}
        {studio.logoUrl && (
          <div className="relative aspect-square max-w-[120px] w-full hidden md:block shrink-0">
            <Image
              src={studio.logoUrl}
              alt={studio.name}
              fill
              className="object-contain"
            />
          </div>
        )}
      </div>

      {/* Description Card */}
      {studio.description && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              About
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
              {studio.description}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Related Scenes */}
      {studio.scenes && studio.scenes.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Film className="h-5 w-5" />
            Scenes
            <Badge variant="outline" className="ml-1 text-xs">
              {studio.scenes.length}
            </Badge>
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {studio.scenes.map((scene) => (
              <SceneCard key={scene.id} scene={scene} />
            ))}
          </div>
        </div>
      )}

      {/* Empty State for Scenes */}
      {(!studio.scenes || studio.scenes.length === 0) && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Film className="h-8 w-8 text-muted-foreground mb-2" />
            <p className="text-muted-foreground">No scenes found for this studio</p>
          </CardContent>
        </Card>
      )}

      {/* Back Button */}
      <div className="pt-4 border-t">
        <Button variant="outline" asChild>
          <Link href="/studios">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Studios
          </Link>
        </Button>
      </div>
    </div>
  )
}