'use client'
import { useState, useEffect, Fragment } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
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
  Search,
  RefreshCw,
  Download,
  AlertTriangle,
  XCircle,
  Check,
  Loader2,
  Activity,
  ChevronRight,
  ChevronDown,
  FileText,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ApiResponse } from '@repo/shared-types'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface DebugGroupMember {
  title: string
  indexer: string
  seeders: number
  size: number
  hasMagnet: boolean
  coreTitle: string
  parsedDate: string | null
}

interface DebugGroup {
  normalizedTitle: string
  memberCount: number
  bestSeeders: number
  bestSize: number
  sourceIndexers: string[]
  members: DebugGroupMember[]
}

interface SubscriptionDebug {
  searchQuery: string
  prowlarrRawCount: number
  prowlarrByIndexer: Record<string, number>
  relevanceFilter: { before: number; after: number; names: string[] }
  groups: DebugGroup[]
  cleanedTitles?: Array<{
    raw: string
    core: string
    date: string | null
    indexer: string
  }>
  filteredOut?: Array<{
    title: string
    indexer: string
    reason: string
  }>
}

interface SubscriptionResultItem {
  subscriptionId: number
  groupsFound: number
  groupsAdded: number
  errors: string[]
  debug?: SubscriptionDebug
}

interface SubscriptionResult {
  results?: SubscriptionResultItem[]
  summary?: { totalFound: number; totalAdded: number }
}

interface RichLogEntry {
  id: number
  jobType: string
  status: 'running' | 'completed' | 'completed_with_errors' | 'failed'
  level: 'info' | 'warn' | 'error' | 'debug'
  source: string
  message: string
  duration: number | null
  itemsProcessed: number
  itemsTotal: number
  errorMessage: string | null
  result: SubscriptionResult | null
  startedAt: string
  completedAt: string | null
  createdAt: number
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (m < 60) return `${m}m ${s}s`
  const h = Math.floor(m / 60)
  return `${h}h ${m % 60}m`
}

function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function formatAbsoluteTime(isoString: string): string {
  return new Date(isoString).toLocaleString()
}

function StatusIcon({ status }: { status: RichLogEntry['status'] }): JSX.Element {
  const config = {
    completed: { icon: Check, className: 'text-emerald-500', label: 'Completed', dot: 'bg-emerald-500' },
    failed: { icon: XCircle, className: 'text-red-500', label: 'Failed', dot: 'bg-red-500' },
    running: { icon: Loader2, className: 'text-blue-500 animate-spin', label: 'Running', dot: 'bg-blue-500' },
    completed_with_errors: { icon: AlertTriangle, className: 'text-yellow-500', label: 'Completed with Errors', dot: 'bg-yellow-500' },
  }
  const { icon: Icon, className, label, dot } = config[status]
  return (
    <div className="flex items-center gap-2" title={label}>
      <div className={cn('h-2 w-2 rounded-full', dot)} />
      <Icon className={cn('h-4 w-4', className)} />
    </div>
  )
}

function LevelBadge({ level }: { level: RichLogEntry['level'] }): JSX.Element {
  const config = {
    info: 'text-blue-500 border-blue-500/30 bg-blue-500/10',
    warn: 'text-yellow-500 border-yellow-500/30 bg-yellow-500/10',
    error: 'text-red-500 border-red-500/30 bg-red-500/10',
    debug: 'text-purple-500 border-purple-500/30 bg-purple-500/10',
  }
  return (
    <Badge variant="outline" className={cn('text-xs', config[level])}>
      {level}
    </Badge>
  )
}

function SourceIcon({ jobType }: { jobType: string }): JSX.Element {
  const Icon = jobType === 'subscription_search' ? Search : Activity
  return <Icon className="h-3 w-3" />
}

function ExpandedDetailPanel({ log }: { log: RichLogEntry }): JSX.Element {
  const [showRawJson, setShowRawJson] = useState(false)
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(new Set())

  const toggleGroupExpanded = (index: number): void => {
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(index)) {
        next.delete(index)
      } else {
        next.add(index)
      }
      return next
    })
  }

  // Minimal detail for torrent_monitor
  if (log.jobType === 'torrent_monitor') {
    return (
      <div className="p-4 bg-muted/30 border-t">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span>Duration: {log.duration !== null ? formatDuration(log.duration) : 'Running...'}</span>
          <span>{formatAbsoluteTime(log.startedAt)}</span>
        </div>
      </div>
    )
  }

  const resultData = log.result as SubscriptionResult | null
  const hasSubscriptionResults = log.jobType === 'subscription_search' && resultData?.results

  // Get debug data from first result item
  const firstResultDebug = resultData?.results?.[0]?.debug

  return (
    <div className="p-4 bg-muted/30 border-t space-y-4">
      {/* Timeline row */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <div>
          <span className="text-muted-foreground">Duration:</span>{' '}
          <span className="font-medium">
            {log.duration !== null ? formatDuration(log.duration) : 'Running...'}
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">Items:</span>{' '}
          <span className="font-medium">
            {log.itemsProcessed} / {log.itemsTotal}
          </span>
        </div>
        <div className="text-muted-foreground">
          {formatAbsoluteTime(log.startedAt)}
          {log.completedAt && <> → {formatAbsoluteTime(log.completedAt)}</>}
        </div>
      </div>

      {/* Error message */}
      {log.errorMessage && (
        <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-md">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-destructive">Error</p>
              <p className="text-sm text-destructive/80">{log.errorMessage}</p>
            </div>
          </div>
        </div>
      )}

      {/* Subscription search results */}
      {hasSubscriptionResults && resultData && (
        <div className="space-y-2">
          {/* Pipeline Stats */}
          {firstResultDebug && (
            <div className="flex flex-wrap items-center gap-4 p-3 bg-background/50 border rounded-md">
              <div className="text-sm">
                <span className="text-muted-foreground">Prowlarr Results:</span>{' '}
                <span className="font-medium">{firstResultDebug.prowlarrRawCount}</span>
              </div>
              <div className="text-sm">
                <span className="text-muted-foreground">After Relevance Filter:</span>{' '}
                <span className="font-medium">{firstResultDebug.relevanceFilter.after}</span>
              </div>
              <div className="text-sm">
                <span className="text-muted-foreground">Groups Formed:</span>{' '}
                <span className="font-medium">{firstResultDebug.groups.length}</span>
              </div>
              <div className="text-sm">
                <span className="text-muted-foreground">Groups Added:</span>{' '}
                <span className="font-medium text-emerald-600">{resultData.summary?.totalAdded ?? 0}</span>
              </div>
            </div>
          )}

          {/* Search Query */}
          {firstResultDebug && (
            <div className="space-y-1">
              <div className="text-sm">
                <span className="text-muted-foreground">Query:</span>{' '}
                <span className="font-medium font-mono">&quot;{firstResultDebug.searchQuery}&quot;</span>
              </div>
              <div className="text-sm">
                <span className="text-muted-foreground">Relevance names:</span>{' '}
                <span className="font-mono text-xs">
                  [{firstResultDebug.relevanceFilter.names.map((n) => `"${n}"`).join(', ')}]
                </span>
              </div>
            </div>
          )}

          {/* Prowlarr by Indexer */}
          {firstResultDebug && Object.keys(firstResultDebug.prowlarrByIndexer).length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Prowlarr by Indexer:</span>
              {Object.entries(firstResultDebug.prowlarrByIndexer)
                .sort(([, a], [, b]) => b - a)
                .map(([indexer, count]) => (
                  <Badge key={indexer} variant="secondary" className="text-xs">
                    {indexer} ({count})
                  </Badge>
                ))}
            </div>
          )}

          {/* Cleaned Titles */}
          {firstResultDebug?.cleanedTitles && firstResultDebug.cleanedTitles.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Title Cleaning ({firstResultDebug.cleanedTitles.length} results)</p>
              <div className="max-h-48 overflow-auto border rounded-md">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Raw Title</TableHead>
                      <TableHead>Core Title</TableHead>
                      <TableHead className="w-[100px]">Date</TableHead>
                      <TableHead className="w-[100px]">Indexer</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {firstResultDebug.cleanedTitles.map((ct, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs max-w-[250px] truncate" title={ct.raw}>
                          {ct.raw}
                        </TableCell>
                        <TableCell className="text-xs font-mono text-emerald-600 max-w-[200px] truncate" title={ct.core}>
                          {ct.core}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {ct.date ?? '-'}
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge variant="outline" className="text-xs">{ct.indexer}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Filtered Out */}
          {firstResultDebug?.filteredOut && firstResultDebug.filteredOut.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-red-600">Filtered Out ({firstResultDebug.filteredOut.length} removed)</p>
              <div className="max-h-48 overflow-auto border rounded-md">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead className="w-[100px]">Indexer</TableHead>
                      <TableHead className="w-[200px]">Reason</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {firstResultDebug.filteredOut.map((fo, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs max-w-[300px] truncate" title={fo.title}>
                          {fo.title}
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge variant="outline" className="text-xs">{fo.indexer}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {fo.reason}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Groups Table */}
          {firstResultDebug && firstResultDebug.groups.length > 0 && (
            <div className="space-y-1">
              <p className="text-sm font-medium">Groups</p>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[30px]"></TableHead>
                      <TableHead>Group Title</TableHead>
                      <TableHead className="w-[70px] text-center">Members</TableHead>
                      <TableHead className="w-[90px] text-right">Best Seeders</TableHead>
                      <TableHead>Indexers</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {firstResultDebug.groups.map((group, gIndex) => {
                      const isGroupExpanded = expandedGroups.has(gIndex)
                      return (
                        <Fragment key={gIndex}>
                          <TableRow
                            className="cursor-pointer hover:bg-muted/50"
                            onClick={() => toggleGroupExpanded(gIndex)}
                          >
                            <TableCell>
                              {isGroupExpanded ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </TableCell>
                            <TableCell className="font-medium">
                              {group.normalizedTitle}
                            </TableCell>
                            <TableCell className="text-center">
                              {group.memberCount}
                            </TableCell>
                            <TableCell className="text-right">
                              {group.bestSeeders.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-muted-foreground text-xs">
                              {group.sourceIndexers.join(', ')}
                            </TableCell>
                          </TableRow>
                          {isGroupExpanded && (
                            <TableRow>
                              <TableCell colSpan={5} className="p-0">
                                <div className="p-3 bg-muted/20 space-y-2">
                                  <p className="text-xs font-medium text-muted-foreground">Members</p>
                                  <div className="space-y-1">
                                    {group.members.map((member, mIndex) => (
                                      <div
                                        key={mIndex}
                                        className="flex items-center gap-3 text-xs p-2 bg-background/50 rounded border"
                                      >
                                        <div className="flex-1 min-w-0">
                                          <p className="font-medium truncate">{member.title}</p>
                                          <p className="text-muted-foreground text-[10px]">
                                            {member.coreTitle}
                                            {member.parsedDate && ` | ${member.parsedDate}`}
                                          </p>
                                        </div>
                                        <div className="flex items-center gap-3 shrink-0">
                                          <Badge variant="outline" className="text-[10px]">
                                            {member.indexer}
                                          </Badge>
                                          <span className="text-muted-foreground">
                                            {member.seeders.toLocaleString()} s
                                          </span>
                                          <span className="text-muted-foreground">
                                            {(member.size / (1024 * 1024 * 1024)).toFixed(2)} GB
                                          </span>
                                          {member.hasMagnet && (
                                            <Badge variant="secondary" className="text-[10px]">
                                              MAGNET
                                            </Badge>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </Fragment>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Per-Subscription Breakdown */}
          <div className="space-y-2">
            <p className="text-sm font-medium">Per-Subscription Breakdown</p>
            <div className="space-y-1">
              {resultData.results!.map((r, i) => (
                <div key={i} className="flex items-center gap-3 text-sm">
                  <Badge variant="outline" className="font-mono">
                    #{r.subscriptionId}
                  </Badge>
                  <span>
                    <span className="text-muted-foreground">{r.groupsFound} found</span>
                    {' → '}
                    <span className="text-emerald-600 font-medium">{r.groupsAdded} added</span>
                  </span>
                  {r.errors.length > 0 && (
                    <span className="text-red-600 text-xs">({r.errors.join(', ')})</span>
                  )}
                </div>
              ))}
            </div>
            {resultData.summary && (
              <div className="flex items-center gap-4 pt-2 border-t text-sm">
                <span>
                  <span className="text-muted-foreground">Total found:</span>{' '}
                  <span className="font-medium">{resultData.summary.totalFound}</span>
                </span>
                <span>
                  <span className="text-muted-foreground">Total added:</span>{' '}
                  <span className="font-medium text-emerald-600">{resultData.summary.totalAdded}</span>
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Raw JSON toggle */}
      {log.result && !hasSubscriptionResults && (
        <div>
          <button
            type="button"
            onClick={() => setShowRawJson(!showRawJson)}
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            {showRawJson ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            Raw JSON
          </button>
          {showRawJson && (
            <pre className="mt-2 p-3 bg-background border rounded-md text-xs overflow-auto max-h-48">
              {JSON.stringify(log.result, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  )
}

const SOURCE_LABELS: Record<string, string> = {
  subscription_search: 'Subscription Search',
  torrent_monitor: 'Torrent Monitor',
  metadata_refresh: 'Metadata Refresh',
  cleanup: 'Cleanup',
}

export function LogsView(): JSX.Element {
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set())
  const [activeSource, setActiveSource] = useState<string>('all')
  const [levelFilter, setLevelFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['logs', { activeSource, levelFilter, searchQuery, dateFrom, dateTo, page }],
    queryFn: () => {
      const params = new URLSearchParams()
      params.set('page', String(page))
      params.set('limit', '50')
      if (activeSource !== 'all') params.set('source', activeSource)
      if (levelFilter !== 'all') params.set('level', levelFilter)
      if (searchQuery) params.set('search', searchQuery)
      if (dateFrom) params.set('dateFrom', new Date(dateFrom).toISOString())
      if (dateTo) params.set('dateTo', new Date(dateTo + 'T23:59:59').toISOString())
      return api.get<ApiResponse<RichLogEntry[]>>(`/api/logs?${params}`)
    },
  })

  // Polling every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      refetch()
    }, 10000)
    return () => clearInterval(interval)
  }, [refetch])

  const logs = data?.data ?? []

  // Build job type counts from ALL logs
  const jobTypeCounts = logs.reduce<Record<string, number>>((acc, log) => {
    acc[log.jobType] = (acc[log.jobType] ?? 0) + 1
    return acc
  }, {})

  // Filter logs by source tab
  const filteredLogs = logs.filter((log) => {
    if (activeSource !== 'all' && log.jobType !== activeSource) return false
    if (levelFilter !== 'all' && log.level !== levelFilter) return false
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      const matchesMessage = log.message.toLowerCase().includes(q)
      const matchesError = log.errorMessage?.toLowerCase().includes(q) ?? false
      const matchesSource = log.source.toLowerCase().includes(q)
      if (!matchesMessage && !matchesError && !matchesSource) return false
    }
    return true
  })

  const toggleExpanded = (id: number): void => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Logs</h1>
          <p className="text-muted-foreground">Job execution history</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isRefetching}>
            <RefreshCw className={cn('h-4 w-4', isRefetching && 'animate-spin')} />
          </Button>
          <Button variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {/* Row 1: Search + Source + Level */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search logs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Source dropdown */}
          <Select value={activeSource} onValueChange={setActiveSource}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Filter by source" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                All Sources ({logs.length})
              </SelectItem>
              {Object.entries(jobTypeCounts)
                .sort(([, a], [, b]) => b - a)
                .map(([type, count]) => (
                  <SelectItem key={type} value={type}>
                    {SOURCE_LABELS[type] ?? type} ({count})
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>

          {/* Level dropdown */}
          <Select value={levelFilter} onValueChange={setLevelFilter}>
            <SelectTrigger className="w-[120px]">
              <SelectValue placeholder="Level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Levels</SelectItem>
              <SelectItem value="info">Info</SelectItem>
              <SelectItem value="debug">Debug</SelectItem>
              <SelectItem value="error">Error</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Row 2: Date filter */}
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-[150px]"
            placeholder="From"
          />
          <span className="text-muted-foreground text-sm">—</span>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-[150px]"
            placeholder="To"
          />
          {(dateFrom || dateTo) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDateFrom('')
                setDateTo('')
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[80px]">Status</TableHead>
                <TableHead className="w-[80px]">Level</TableHead>
                <TableHead className="w-[140px]">Source</TableHead>
                <TableHead>Message</TableHead>
                <TableHead className="w-[80px]">Duration</TableHead>
                <TableHead className="w-[100px]">Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[1, 2, 3, 4, 5].map((i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-6" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-10" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : filteredLogs.length === 0 ? (
        <div className="text-center py-12">
          <FileText className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No logs found</p>
        </div>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[80px]">Status</TableHead>
                <TableHead className="w-[80px]">Level</TableHead>
                <TableHead className="w-[140px]">Source</TableHead>
                <TableHead>Message</TableHead>
                <TableHead className="w-[80px]">Duration</TableHead>
                <TableHead className="w-[100px]">Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLogs.map((log) => {
                const isExpanded = expandedIds.has(log.id)
                const isTorrentMonitor = log.jobType === 'torrent_monitor'
                const muted = activeSource === 'all' && isTorrentMonitor

                return (
                  <Fragment key={log.id}>
                    <TableRow
                      onClick={() => toggleExpanded(log.id)}
                      className={cn(
                        'cursor-pointer transition-colors hover:bg-muted/50',
                        muted && 'opacity-50'
                      )}
                    >
                      <TableCell>
                        <StatusIcon status={log.status} />
                      </TableCell>
                      <TableCell>
                        <LevelBadge level={log.level} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <SourceIcon jobType={log.jobType} />
                          <span className="text-sm truncate">
                            {SOURCE_LABELS[log.jobType] ?? log.source}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className={cn('font-medium', muted && 'text-sm')}>{log.message}</p>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {log.duration !== null ? formatDuration(log.duration) : '-'}
                      </TableCell>
                      <TableCell
                        className="text-muted-foreground text-sm"
                        title={formatAbsoluteTime(log.startedAt)}
                      >
                        {formatRelativeTime(log.createdAt)}
                      </TableCell>
                    </TableRow>
                    {isExpanded && (
                      <TableRow>
                        <TableCell colSpan={6} className="p-0">
                          <ExpandedDetailPanel log={log} />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {filteredLogs.length > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {filteredLogs.length} entries (auto-refresh every 10s)
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
