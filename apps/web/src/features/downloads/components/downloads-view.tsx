'use client'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { useDownloads } from '@/hooks/use-downloads'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Ban,
  MoreVertical,
  Download,
  Search,
  AlertCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

const statusColors: Record<string, string> = {
  pending: 'bg-yellow-500',
  queued: 'bg-blue-500',
  downloading: 'bg-green-500',
  completed: 'bg-green-600',
  organized: 'bg-green-700',
  failed: 'bg-red-500',
  paused: 'bg-orange-500',
  seeding: 'bg-teal-500',
}

function DownloadRow({
  download,
  onPause,
  onResume,
  onRetry,
  onRemove,
  onBan,
  isSelected,
  onToggleSelect,
}: {
  download: {
    id: number
    torrentName: string
    progress: number
    downloadSpeed: number
    eta: number
    status: string
    fileSize: number | null
    errorMessage: string | null
    addedAt: number | string
  }
  onPause: (id: number) => void
  onResume: (id: number) => void
  onRetry: (id: number) => void
  onRemove: (id: number) => void
  onBan: (id: number) => void
  isSelected: boolean
  onToggleSelect: (id: number) => void
}): JSX.Element {
  const isActive = download.status === 'downloading' || download.status === 'queued' || download.status === 'pending'
  const isDownloading = download.status === 'downloading'
  const isFailed = download.status === 'failed'

  return (
    <TableRow className={cn(isSelected && 'bg-muted/50')}>
      <TableCell>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(download.id)}
          className="h-4 w-4 rounded border-input"
        />
      </TableCell>
      <TableCell className="font-medium max-w-md">
        <div className="truncate">{download.torrentName}</div>
        {download.errorMessage && (
          <div className="flex items-center gap-1 text-xs text-destructive mt-1">
            <AlertCircle className="h-3 w-3" />
            {download.errorMessage}
          </div>
        )}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          {isActive && (
            <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className={cn('h-full transition-all', statusColors[download.status] ?? 'bg-primary')}
                style={{ width: `${download.progress}%` }}
              />
            </div>
          )}
            <span className="text-sm text-muted-foreground w-12">
              {download.progress}%
            </span>
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground">
        {download.fileSize ? formatSize(download.fileSize) : '-'}
      </TableCell>
      <TableCell className="text-muted-foreground">
        {isActive && download.downloadSpeed > 0 ? formatSpeed(download.downloadSpeed) : '-'}
      </TableCell>
      <TableCell className="text-muted-foreground">
        {isDownloading ? formatEta(download.eta) : '--'}
      </TableCell>
      <TableCell>
        <Badge variant="outline" className={cn(isFailed && 'border-destructive')}>
          {download.status}
        </Badge>
      </TableCell>
      <TableCell className="text-muted-foreground text-sm">
        {formatTimeAgo(download.addedAt)}
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {(download.status === 'downloading' || download.status === 'queued') && (
              <DropdownMenuItem onClick={() => onPause(download.id)}>
                <Pause className="mr-2 h-4 w-4" />
                Pause
              </DropdownMenuItem>
            )}
            {download.status === 'paused' && (
              <DropdownMenuItem onClick={() => onResume(download.id)}>
                <Play className="mr-2 h-4 w-4" />
                Resume
              </DropdownMenuItem>
            )}
            {isFailed && (
              <DropdownMenuItem onClick={() => onRetry(download.id)}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Retry
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onBan(download.id)}
              className="text-destructive"
            >
              <Ban className="mr-2 h-4 w-4" />
              Sil & Bir Daha İndirme
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onRemove(download.id)}
              className="text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Remove
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}

export function DownloadsView(): JSX.Element {
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const queryClient = useQueryClient()

  const { data, isLoading, dataUpdatedAt } = useDownloads({
    status: statusFilter === 'all' ? undefined : statusFilter,
    limit: 100,
  })

  const toggleSelect = (id: number): void => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const toggleSelectAll = (): void => {
    if (selectedIds.size === filteredDownloads.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredDownloads.map((d) => d.id)))
    }
  }

  const handleBulkPause = async (): Promise<void> => {
    if (selectedIds.size === 0) return
    try {
      await api.post('/api/downloads/bulk', { action: 'pause', ids: Array.from(selectedIds) })
      toast.success(`${selectedIds.size} downloads paused`)
      setSelectedIds(new Set())
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    } catch {
      toast.error('Failed to pause downloads')
    }
  }

  const handleBulkResume = async (): Promise<void> => {
    if (selectedIds.size === 0) return
    try {
      await api.post('/api/downloads/bulk', { action: 'resume', ids: Array.from(selectedIds) })
      toast.success(`${selectedIds.size} downloads resumed`)
      setSelectedIds(new Set())
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    } catch {
      toast.error('Failed to resume downloads')
    }
  }

  const handleBulkRemove = async (): Promise<void> => {
    if (selectedIds.size === 0) return
    if (!confirm(`Are you sure you want to remove ${selectedIds.size} download(s)? This will also remove them from qBittorrent.`)) return
    try {
      await api.post('/api/downloads/bulk', { action: 'remove', ids: Array.from(selectedIds) })
      toast.success(`${selectedIds.size} downloads removed`)
      setSelectedIds(new Set())
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    } catch {
      toast.error('Failed to remove downloads')
    }
  }

  const handleBulkBan = async (): Promise<void> => {
    if (selectedIds.size === 0) return
    if (!confirm(`Seçilen ${selectedIds.size} torrent silinecek ve bir daha indirilmeyecek. Emin misiniz?`)) return
    try {
      await api.post('/api/downloads/bulk', { action: 'remove_blacklist', ids: Array.from(selectedIds) })
      toast.success(`${selectedIds.size} torrent kara listeye eklendi`)
      setSelectedIds(new Set())
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    } catch {
      toast.error('Failed to ban downloads')
    }
  }

  const clearSelection = (): void => setSelectedIds(new Set())

  const handlePause = async (id: number): Promise<void> => {
    try {
      await api.post(`/api/downloads/${id}/pause`)
      toast.success('Download paused')
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    } catch {
      toast.error('Failed to pause download')
    }
  }

  const handleResume = async (id: number): Promise<void> => {
    try {
      await api.post(`/api/downloads/${id}/resume`)
      toast.success('Download resumed')
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    } catch {
      toast.error('Failed to resume download')
    }
  }

  const handleRetry = async (id: number): Promise<void> => {
    try {
      await api.post(`/api/downloads/${id}/retry`)
      toast.success('Download retry initiated')
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    } catch {
      toast.error('Failed to retry download')
    }
  }

  const handleRemove = async (id: number): Promise<void> => {
    if (!confirm('Are you sure you want to remove this download? This will also remove it from qBittorrent.')) return
    try {
      await api.delete(`/api/downloads/${id}`)
      toast.success('Download removed')
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    } catch {
      toast.error('Failed to remove download')
    }
  }

  const handleBan = async (id: number): Promise<void> => {
    if (!confirm('Bu torrent silinecek ve bir daha indirilmeyecek. Emin misiniz?')) return
    try {
      await api.delete(`/api/downloads/${id}?blacklist=true`)
      toast.success('Torrent silindi ve kara listeye eklendi')
      queryClient.invalidateQueries({ queryKey: ['downloads'] })
    } catch {
      toast.error('Failed to ban download')
    }
  }

  const downloads = data?.data ?? []

  const filteredDownloads = downloads.filter((dl) => {
    const matchesSearch = dl.torrentName.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = statusFilter === 'all' || dl.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const activeCount = downloads.filter(
    (d) => d.status === 'downloading' || d.status === 'queued' || d.status === 'pending'
  ).length

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Downloads</h1>
          <p className="text-muted-foreground">
            Manage your download queue
            {activeCount > 0 && (
              <span className="ml-2 text-primary">
                ({activeCount} active)
              </span>
            )}
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          Last updated: {new Date(dataUpdatedAt).toLocaleTimeString()}
        </p>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Filter downloads..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex gap-1 border rounded-lg p-1">
          {['all', 'downloading', 'paused', 'completed', 'failed'].map((status) => (
            <Button
              key={status}
              variant={statusFilter === status ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setStatusFilter(status)}
            >
              {status === 'all' ? 'All' : status.charAt(0).toUpperCase() + status.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Skeleton className="h-4 w-4" />
                </TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Size</TableHead>
                <TableHead>Speed</TableHead>
                <TableHead>ETA</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="w-[70px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[1, 2, 3, 4, 5].map((i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-4" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-2 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : filteredDownloads.length === 0 ? (
        <div className="text-center py-12">
          <Download className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No downloads found</p>
        </div>
      ) : (
        <Card>
          {selectedIds.size > 0 && (
            <div className="flex items-center gap-4 px-4 py-3 border-b bg-muted/50">
              <span className="text-sm font-medium">
                {selectedIds.size} selected
              </span>
              <div className="flex gap-2">
                {filteredDownloads.some(d => selectedIds.has(d.id) && (d.status === 'downloading' || d.status === 'queued' || d.status === 'pending')) && (
                  <Button size="sm" variant="outline" onClick={handleBulkPause}>
                    <Pause className="mr-1 h-4 w-4" />
                    Pause
                  </Button>
                )}
                {filteredDownloads.some(d => selectedIds.has(d.id) && d.status === 'paused') && (
                  <Button size="sm" variant="outline" onClick={handleBulkResume}>
                    <Play className="mr-1 h-4 w-4" />
                    Resume
                  </Button>
                )}
                <Button size="sm" variant="destructive" onClick={handleBulkRemove}>
                  <Trash2 className="mr-1 h-4 w-4" />
                  Remove
                </Button>
                <Button size="sm" variant="destructive" onClick={handleBulkBan}>
                  <Ban className="mr-1 h-4 w-4" />
                  Bir Daha İndirme
                </Button>
              </div>
              <Button size="sm" variant="ghost" onClick={clearSelection} className="ml-auto">
                Clear
              </Button>
            </div>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.size === filteredDownloads.length && filteredDownloads.length > 0}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-input"
                  />
                </TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Size</TableHead>
                <TableHead>Speed</TableHead>
                <TableHead>ETA</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="w-[70px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredDownloads.map((download) => (
                <DownloadRow
                  key={download.id}
                  download={download}
                  onPause={handlePause}
                  onResume={handleResume}
                  onRetry={handleRetry}
                  onRemove={handleRemove}
                  onBan={handleBan}
                  isSelected={selectedIds.has(download.id)}
                  onToggleSelect={toggleSelect}
                />
              ))}
            </TableBody>
          </Table>
        </Card>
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

function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond === 0) return '0 B/s'
  const k = 1024
  const sizes = ['B/s', 'KB/s', 'MB/s', 'GB/s']
  const i = Math.floor(Math.log(bytesPerSecond) / Math.log(k))
  return `${(bytesPerSecond / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
}

function formatEta(seconds: number): string {
  if (seconds < 0 || !isFinite(seconds) || seconds > 31536000) return '--'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

function formatTimeAgo(timestamp: number | string): string {
  const ts = typeof timestamp === 'string' ? new Date(timestamp).getTime() : timestamp
  const now = Date.now()
  const diff = now - ts
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (days > 0) return `${days}d ago`
  if (hours > 0) return `${hours}h ago`
  if (minutes > 0) return `${minutes}m ago`
  return 'just now'
}
