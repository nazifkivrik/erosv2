'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useScene } from '@/hooks/use-scenes'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  ArrowLeft,
  Film,
  Calendar,
  Clock,
  Building2,
  User,
  Folder,
  ExternalLink,
  File,
  Image as ImageIcon,
  Hash,
} from 'lucide-react'
import type { Scene } from '@repo/shared-types'

type SceneWithRelations = Scene & {
  performers: { id: number; name: string; imageUrl: string | null }[]
  studios: { id: number; name: string; logoUrl: string | null }[]
  downloadStatus: string | null
  downloadProgress: number | null
  fileSize: number | null
  fileName: string | null
}

function formatDuration(seconds: number | null): string {
  if (!seconds) return 'Unknown'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (hours > 0) {
    return `${hours}h ${minutes}m`
  }
  return `${minutes}m`
}

function formatFileSize(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024)
  if (gb >= 1) return `${gb.toFixed(2)} GB`
  const mb = bytes / (1024 * 1024)
  if (mb >= 1) return `${mb.toFixed(2)} MB`
  const kb = bytes / 1024
  return `${kb.toFixed(2)} KB`
}

interface SceneDetailViewProps {
  sceneId: number
}

export function SceneDetailView({ sceneId }: SceneDetailViewProps): JSX.Element {
  const router = useRouter()
  const { data, isLoading, isError } = useScene(sceneId)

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
        <p className="text-muted-foreground">Scene not found</p>
        <Button variant="link" className="mt-4" onClick={() => router.back()}>
          Back to search
        </Button>
      </div>
    )
  }

  const scene = data.data as SceneWithRelations

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Button variant="ghost" size="icon" className="shrink-0 mt-1" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight">
              {scene.title || 'Untitled Scene'}
            </h1>
          </div>

          {/* Metadata chips */}
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            {scene.date && (
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                <span>{scene.date}</span>
              </div>
            )}
            {scene.duration && (
              <div className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                <span>{formatDuration(scene.duration)}</span>
              </div>
            )}
            {scene.folderPath && (
              <div className="flex items-center gap-1.5">
                <Folder className="h-4 w-4" />
                <span className="truncate max-w-[300px]">{scene.folderPath}</span>
              </div>
            )}
          </div>

          {/* External IDs */}
          {scene.externalIds && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {scene.externalIds.tpdb && (
                <a
                  href={`https://metadataapi.net/scene/${scene.externalIds.tpdb}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Hash className="h-3.5 w-3.5" />
                  <span>TPDB</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {scene.externalIds.stashdb && (
                <a
                  href={`https://stashdb.org/scenes/${scene.externalIds.stashdb}`}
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
        {/* Left Column: Cover Image + Gallery */}
        <div className="space-y-4">
          {/* Cover Image */}
          <Card className="overflow-hidden">
            <div className="aspect-[3/4] relative bg-muted">
              {scene.coverUrl ? (
                <img
                  src={scene.coverUrl}
                  alt={scene.title ?? ''}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex items-center justify-center h-full">
                  <Film className="h-12 w-12 text-muted-foreground" />
                </div>
              )}
            </div>
          </Card>

          {/* Image Gallery */}
          {scene.images && scene.images.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <ImageIcon className="h-4 w-4" />
                  Gallery
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-2">
                  {scene.images.slice(0, 9).map((img, idx) => (
                    <a
                      key={idx}
                      href={img}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="aspect-square relative bg-muted rounded-md overflow-hidden hover:ring-2 hover:ring-primary transition-all"
                    >
                      <img src={img} alt="" className="w-full h-full object-cover rounded" />
                    </a>
                  ))}
                </div>
                {scene.images.length > 9 && (
                  <p className="text-xs text-muted-foreground mt-2 text-center">
                    +{scene.images.length - 9} more images
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Details */}
        <div className="md:col-span-2 space-y-4">
          {/* Description */}
          {scene.description && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Description</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {scene.description}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Studios */}
          {scene.studios && scene.studios.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  Studios
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  {scene.studios.map((studio) => (
                    <Link
                      key={studio.id}
                      href={`/studios/${studio.id}`}
                      className="flex items-center gap-3 p-2 rounded-md bg-muted/50 hover:bg-muted transition-colors"
                    >
                      {studio.logoUrl ? (
                        <div className="relative w-10 h-10 shrink-0">
                          <Image
                            src={studio.logoUrl}
                            alt={studio.name}
                            fill
                            className="object-contain"
                          />
                        </div>
                      ) : (
                        <div className="w-10 h-10 bg-muted rounded-md flex items-center justify-center">
                          <Building2 className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )}
                      <span className="text-sm font-medium">{studio.name}</span>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Performers */}
          {scene.performers && scene.performers.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Performers
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  {scene.performers.map((performer) => (
                    <Link
                      key={performer.id}
                      href={`/performers/${performer.id}`}
                      className="flex items-center gap-3 p-2 rounded-md bg-muted/50 hover:bg-muted transition-colors"
                    >
                      {performer.imageUrl ? (
                        <div className="relative w-10 h-10 shrink-0">
                          <Image
                            src={performer.imageUrl}
                            alt={performer.name}
                            fill
                            className="object-cover rounded-md"
                          />
                        </div>
                      ) : (
                        <div className="w-10 h-10 bg-muted rounded-md flex items-center justify-center">
                          <User className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )}
                      <span className="text-sm font-medium">{performer.name}</span>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* File Info */}
          {scene.folderPath && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <File className="h-4 w-4" />
                  File Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {/* Download Status */}
                {scene.downloadStatus && (
                  <div className="flex items-start gap-2">
                    <span className="text-muted-foreground w-20 shrink-0">Download:</span>
                    <Badge variant={scene.downloadStatus === 'completed' ? 'default' : scene.downloadStatus === 'failed' ? 'destructive' : 'secondary'} className="text-xs">
                      {scene.downloadStatus}
                    </Badge>
                  </div>
                )}
                {/* Video File */}
                {scene.fileName && (
                  <>
                    <div className="flex items-start gap-2">
                      <span className="text-muted-foreground w-20 shrink-0">File:</span>
                      <span className="font-mono text-xs break-all">{scene.fileName}</span>
                    </div>
                    {scene.fileSize && (
                      <div className="flex items-start gap-2">
                        <span className="text-muted-foreground w-20 shrink-0">Size:</span>
                        <span>{(scene.fileSize / (1024 * 1024 * 1024)).toFixed(2)} GB</span>
                      </div>
                    )}
                  </>
                )}
                {scene.nfoPath && (
                  <div className="flex items-start gap-2">
                    <span className="text-muted-foreground w-20 shrink-0">NFO:</span>
                    <span className="font-mono text-xs break-all">{scene.nfoPath}</span>
                  </div>
                )}
                <div className="flex items-start gap-2">
                  <span className="text-muted-foreground w-20 shrink-0">Folder:</span>
                  <span className="font-mono text-xs break-all">{scene.folderPath}</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Back Button */}
      <div className="pt-4 border-t">
        <Button variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Search
        </Button>
      </div>
    </div>
  )
}