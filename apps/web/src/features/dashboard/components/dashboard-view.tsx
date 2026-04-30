'use client'
import { useDashboardStats, useActiveDownloads, useRecentActivity } from '@/hooks/use-dashboard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Download, Star, Play, Activity } from 'lucide-react'
import { cn } from '@/lib/utils'

function StatsCards(): JSX.Element {
  const { data: stats, isLoading } = useDashboardStats()

  const items = [
    { label: 'Total Scenes', value: stats?.data?.totalScenes ?? 0, icon: Activity, color: 'text-blue-500' },
    { label: 'Active Subscriptions', value: stats?.data?.activeSubscriptions ?? 0, icon: Star, color: 'text-yellow-500' },
    { label: 'Active Downloads', value: stats?.data?.activeDownloads ?? 0, icon: Download, color: 'text-green-500' },
    { label: 'System Status', value: stats?.data?.systemStatus ?? 'unknown', icon: Play, color: stats?.data?.systemStatus === 'healthy' ? 'text-green-500' : 'text-red-500', isStatus: true },
  ]

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {items.map((_, i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <Card key={item.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {item.label}
              </CardTitle>
              <Icon className={cn('h-4 w-4', item.color)} />
            </CardHeader>
            <CardContent>
              {item.isStatus ? (
                <Badge variant={stats?.data?.systemStatus === 'healthy' ? 'default' : 'destructive'}>
                  {String(stats?.data?.systemStatus ?? 'unknown')}
                </Badge>
              ) : (
                <div className="text-2xl font-bold">{item.value}</div>
              )}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

function ActiveDownloadsList(): JSX.Element {
  const { data: downloads, isLoading } = useActiveDownloads({ limit: 5 })

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Active Downloads</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-2 w-full" />
            </div>
          ))}
        </CardContent>
      </Card>
    )
  }

  const items = downloads?.data ?? []

  if (items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Active Downloads</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No active downloads</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Active Downloads</CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <a href="/downloads">View all</a>
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {items.map((download) => (
          <div key={download.id} className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium truncate flex-1 mr-2">
                {download.torrentName}
              </span>
              <Badge variant="outline">{download.status}</Badge>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${download.progress}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground w-12 text-right">
                {download.progress}%
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{formatSpeed(download.downloadSpeed)}</span>
              <span>ETA: {formatEta(download.eta)}</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function RecentActivityList(): JSX.Element {
  const { data: activity, isLoading } = useRecentActivity({ limit: 10 })

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </CardContent>
      </Card>
    )
  }

  const items = activity?.data ?? []

  if (items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No recent activity</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Recent Activity</CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <a href="/logs">View all</a>
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.map((item) => (
          <div key={item.id} className="flex items-start gap-3 text-sm">
            <Activity className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
            <div className="flex-1">
              <p>{item.message}</p>
              <p className="text-xs text-muted-foreground">
                {formatTimeAgo(item.createdAt)}
              </p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond === 0) return '0 B/s'
  const k = 1024
  const sizes = ['B/s', 'KB/s', 'MB/s', 'GB/s']
  const i = Math.floor(Math.log(bytesPerSecond) / Math.log(k))
  return `${(bytesPerSecond / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
}

function formatEta(seconds: number): string {
  if (seconds < 0 || !isFinite(seconds)) return '--'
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

export function DashboardView(): JSX.Element {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Overview of your Eros system</p>
      </div>

      <StatsCards />

      <div className="grid gap-4 md:grid-cols-2">
        <ActiveDownloadsList />
        <RecentActivityList />
      </div>
    </div>
  )
}
