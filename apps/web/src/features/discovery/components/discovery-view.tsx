'use client'
import { useState } from 'react'
import { useDiscovery, useAddToDownloadQueue, useAutoRelate } from '@/hooks/use-discovery'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Search, Download, Loader2, HardDrive, Users, Building2, Link } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface SearchResult {
  guid: string
  title: string
  size: number
  infoHash: string
  seeders: number
  leechers: number
  indexer: string
  publishDate: string
  downloadUrl: string | null
  magnetUrl: string | null
}

function SearchResultCard({
  result,
  onDownload,
  isDownloading,
}: {
  result: SearchResult
  onDownload: () => void
  isDownloading: boolean
}): JSX.Element {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-sm font-medium line-clamp-2">{result.title}</CardTitle>
          <Badge variant="outline" className="shrink-0">
            {result.indexer}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0 space-y-3">
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <HardDrive className="h-3 w-3" />
            {formatSize(result.size)}
          </span>
          <span className="flex items-center gap-1">
            <Users className="h-3 w-3" />
            {result.seeders} seeders
          </span>
          <span>{result.publishDate}</span>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            className="flex-1"
            onClick={onDownload}
            disabled={isDownloading}
          >
            {isDownloading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Download
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function AutoRelateDialog({
  sceneId,
  open,
  onOpenChange,
}: {
  sceneId: number
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [selectedPerformerId, setSelectedPerformerId] = useState<string>('')
  const [selectedStudioId, setSelectedStudioId] = useState<string>('')
  const autoRelate = useAutoRelate()

  const handleRelate = () => {
    autoRelate.mutate(
      {
        sceneId,
        performerId: selectedPerformerId ? Number(selectedPerformerId) : undefined,
        studioId: selectedStudioId ? Number(selectedStudioId) : undefined,
      },
      {
        onSuccess: () => {
          toast.success('Relation created successfully!')
          onOpenChange(false)
        },
        onError: () => {
          toast.error('Failed to create relation')
        },
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Relation</DialogTitle>
          <DialogDescription>
            Associate this download with a performer or studio
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Performer (optional)</label>
            <Select value={selectedPerformerId} onValueChange={setSelectedPerformerId}>
              <SelectTrigger>
                <SelectValue placeholder="Select performer" />
              </SelectTrigger>
              <SelectContent>
                {/* TODO: Load performers list */}
                <SelectItem value="1">Performer 1</SelectItem>
                <SelectItem value="2">Performer 2</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Studio (optional)</label>
            <Select value={selectedStudioId} onValueChange={setSelectedStudioId}>
              <SelectTrigger>
                <SelectValue placeholder="Select studio" />
              </SelectTrigger>
              <SelectContent>
                {/* TODO: Load studios list */}
                <SelectItem value="1">Studio 1</SelectItem>
                <SelectItem value="2">Studio 2</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleRelate} disabled={autoRelate.isPending}>
            {autoRelate.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Relation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function DiscoveryView(): JSX.Element {
  const [searchQuery, setSearchQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [downloadingHashes, setDownloadingHashes] = useState<Set<string>>(new Set())
  const [relateSceneId, setRelateSceneId] = useState<number | null>(null)

  const discovery = useDiscovery()
  const addToQueue = useAddToDownloadQueue()

  const handleSearch = async () => {
    if (!searchQuery.trim()) return

    setHasSearched(true)
    setResults([])

    try {
      const response = await discovery.mutateAsync(searchQuery)
      if (response.success && response.data) {
        setResults(response.data)
      }
    } catch (err) {
      const message = (err as Error)?.message || 'Search failed'
      toast.error(message)
    }
  }

  const handleDownload = async (result: SearchResult) => {
    setDownloadingHashes((prev) => new Set(prev).add(result.infoHash))

    try {
      await addToQueue.mutateAsync({
        infoHash: result.infoHash,
        torrentName: result.title,
        magnetUri: result.magnetUrl ?? undefined,
        downloadUrl: result.downloadUrl ?? undefined,
      })
      toast.success('Added to download queue!')

      // Show auto-relate dialog after successful download
      // In real implementation, the API would return the sceneId
      // setRelateSceneId(sceneId)
    } catch {
      toast.error('Failed to add to download queue')
    } finally {
      setDownloadingHashes((prev) => {
        const next = new Set(prev)
        next.delete(result.infoHash)
        return next
      })
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch()
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search for torrents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className="pl-10"
          />
        </div>
        <Button onClick={handleSearch} disabled={discovery.isPending || !searchQuery.trim()}>
          {discovery.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Search className="mr-2 h-4 w-4" />
          )}
          Search
        </Button>
      </div>

      {hasSearched && (
        <div>
          {discovery.isPending ? (
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <Card key={i}>
                  <CardHeader className="p-4">
                    <Skeleton className="h-4 w-3/4" />
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <Skeleton className="h-3 w-1/2" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Found {results.length} results
              </p>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {results.map((result) => (
                  <SearchResultCard
                    key={result.infoHash}
                    result={result}
                    onDownload={() => handleDownload(result)}
                    isDownloading={downloadingHashes.has(result.infoHash)}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No results found</p>
            </div>
          )}
        </div>
      )}

      {!hasSearched && (
        <div className="text-center py-12">
          <Search className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">
            Enter a search term to find torrents
          </p>
        </div>
      )}

      {relateSceneId && (
        <AutoRelateDialog
          sceneId={relateSceneId}
          open={!!relateSceneId}
          onOpenChange={(open) => !open && setRelateSceneId(null)}
        />
      )}
    </div>
  )
}

function formatSize(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024)
  if (gb >= 1) return `${gb.toFixed(2)} GB`
  const mb = bytes / (1024 * 1024)
  return `${mb.toFixed(2)} MB`
}
