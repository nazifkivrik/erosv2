'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useSubscriptions } from '@/hooks/use-subscriptions'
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
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SubscriptionDetailDialog } from './subscription-detail-dialog'
import {
  Pause,
  Play,
  Trash2,
  MoreVertical,
  LayoutGrid,
  List,
  Search,
  Building2,
  User,
  Star,
  ChevronRight,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { ApiResponse } from '@repo/shared-types'
import type { Subscription } from '@repo/shared-types'

type ViewMode = 'card' | 'table'

const StatusFilter = {
  ALL: 'all',
  ACTIVE: 'active',
  PAUSED: 'paused',
} as const

const TypeFilter = {
  ALL: 'all',
  PERFORMER: 'performer',
  STUDIO: 'studio',
} as const

type StatusFilter = (typeof StatusFilter)[keyof typeof StatusFilter]
type TypeFilter = (typeof TypeFilter)[keyof typeof TypeFilter]

// Mutation functions that create mutations on-the-fly with the correct ID
function useSubscriptionActions() {
  const queryClient = useQueryClient()

  const pauseSubscription = (id: number) => {
    return api.post<ApiResponse<Subscription>>(`/api/subscriptions/${id}/pause`)
  }

  const resumeSubscription = (id: number) => {
    return api.post<ApiResponse<Subscription>>(`/api/subscriptions/${id}/resume`)
  }

  const deleteSubscription = (id: number) => {
    return api.delete<ApiResponse<void>>(`/api/subscriptions/${id}`)
  }

  return {
    pauseSubscription: async (id: number) => {
      try {
        await pauseSubscription(id)
        queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
        toast.success('Subscription paused')
      } catch {
        toast.error('Failed to pause subscription')
      }
    },
    resumeSubscription: async (id: number) => {
      try {
        await resumeSubscription(id)
        queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
        toast.success('Subscription resumed')
      } catch {
        toast.error('Failed to resume subscription')
      }
    },
    deleteSubscription: async (id: number) => {
      try {
        await deleteSubscription(id)
        queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
        toast.success('Subscription deleted')
      } catch {
        toast.error('Failed to delete subscription')
      }
    },
  }
}

type SubscriptionCardProps = {
  subscription: {
    id: number
    type: string
    status: string
    lastSearchedAt: number | null
    performer?: { id: number; name: string; imageUrl: string | null }
    studio?: { id: number; name: string; logoUrl: string | null }
    qualityProfile?: { name: string }
  }
  onOpenDetail: (id: number) => void
  onPause: (id: number) => void
  onResume: (id: number) => void
  onDelete: (id: number) => void
}

function SubscriptionCard({
  subscription,
  onOpenDetail,
  onPause,
  onResume,
  onDelete,
}: SubscriptionCardProps): JSX.Element {
  const isActive = subscription.status === 'active'
  const isPerformer = subscription.type === 'performer'
  const name = isPerformer ? subscription.performer?.name : subscription.studio?.name
  const imageUrl = isPerformer
    ? subscription.performer?.imageUrl
    : subscription.studio?.logoUrl

  return (
    <Card
      className="group relative overflow-hidden cursor-pointer transition-all duration-200 hover:shadow-lg hover:shadow-primary/5 hover:border-primary/20 flex flex-col"
      onClick={() => onOpenDetail(subscription.id)}
    >
      {/* Gradient accent bar at top */}
      <div
        className={cn(
          'absolute top-0 left-0 right-0 h-1 transition-opacity z-10',
          isActive
            ? 'bg-gradient-to-r from-emerald-500/50 via-emerald-500 to-emerald-500/50'
            : 'bg-muted'
        )}
      />

      {/* Large Poster */}
      <div className="relative w-full aspect-[3/4] bg-gradient-to-br from-muted to-muted/50 overflow-hidden">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={name ?? ''}
            className={cn(
              'w-full h-full transition-transform duration-300 group-hover:scale-105',
              isPerformer ? 'object-cover' : 'object-contain p-4'
            )}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            {isPerformer ? (
              <User className="h-16 w-16 text-muted-foreground/50" />
            ) : (
              <Building2 className="h-16 w-16 text-muted-foreground/50" />
            )}
          </div>
        )}

        {/* Status indicator overlay */}
        <div
          className={cn(
            'absolute top-3 right-3 w-3 h-3 rounded-full border-2 border-background',
            isActive ? 'bg-emerald-500' : 'bg-muted-foreground/50'
          )}
        />
      </div>

      {/* Content below poster */}
      <div className="p-4 flex flex-col flex-1">
        {/* Name & Type */}
        <div className="mb-3">
          <h3 className="font-semibold text-base leading-tight group-hover:text-primary transition-colors line-clamp-1">
            {name}
          </h3>
          <div className="flex items-center gap-1.5 mt-1">
            {isPerformer ? (
              <User className="h-3 w-3 text-muted-foreground" />
            ) : (
              <Building2 className="h-3 w-3 text-muted-foreground" />
            )}
            <span className="text-xs text-muted-foreground capitalize">
              {subscription.type}
            </span>
          </div>
        </div>

        {/* Details */}
        <div className="space-y-1.5 text-sm mb-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
              Quality
            </span>
            <span className="font-medium text-foreground/80">
              {subscription.qualityProfile?.name ?? 'Default'}
            </span>
          </div>
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              Last searched
            </span>
            <span className="font-medium text-foreground/80">
              {subscription.lastSearchedAt
                ? formatTimeAgo(subscription.lastSearchedAt)
                : 'Never'}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 mt-auto pt-3 border-t border-border/50">
          {isActive ? (
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-8 text-xs"
              onClick={(e) => {
                e.stopPropagation()
                onPause(subscription.id)
              }}
            >
              <Pause className="mr-1.5 h-3.5 w-3.5" />
              Pause
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-8 text-xs"
              onClick={(e) => {
                e.stopPropagation()
                onResume(subscription.id)
              }}
            >
              <Play className="mr-1.5 h-3.5 w-3.5" />
              Resume
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-destructive"
            onClick={(e) => {
              e.stopPropagation()
              onDelete(subscription.id)
            }}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs text-muted-foreground"
            onClick={(e) => {
              e.stopPropagation()
              onOpenDetail(subscription.id)
            }}
          >
            Details
            <ChevronRight className="ml-1 h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </Card>
  )
}

type SubscriptionRowProps = {
  subscription: {
    id: number
    type: string
    status: string
    lastSearchedAt: number | null
    performer?: { id: number; name: string; imageUrl: string | null }
    studio?: { id: number; name: string; logoUrl: string | null }
    qualityProfile?: { name: string }
  }
  onOpenDetail: (id: number) => void
  onPause: (id: number) => void
  onResume: (id: number) => void
  onDelete: (id: number) => void
}

function SubscriptionRow({
  subscription,
  onOpenDetail,
  onPause,
  onResume,
  onDelete,
}: SubscriptionRowProps): JSX.Element {
  const isActive = subscription.status === 'active'
  const isPerformer = subscription.type === 'performer'
  const name = isPerformer ? subscription.performer?.name : subscription.studio?.name
  const imageUrl = isPerformer
    ? subscription.performer?.imageUrl
    : subscription.studio?.logoUrl

  return (
    <TableRow
      className="cursor-pointer transition-colors hover:bg-muted/50"
      onClick={() => onOpenDetail(subscription.id)}
    >
      <TableCell className="font-medium">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center overflow-hidden border border-border/50">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt={name ?? ''}
                className={cn(
                  'w-full h-full',
                  !isPerformer && 'object-contain p-0.5'
                )}
              />
            ) : isPerformer ? (
              <User className="h-4 w-4 text-muted-foreground" />
            ) : (
              <Building2 className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
          <Link
            href={`/subscriptions/${subscription.id}`}
            className="hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {name}
          </Link>
        </div>
      </TableCell>
      <TableCell>
        <Badge variant="outline" className="capitalize">
          {subscription.type}
        </Badge>
      </TableCell>
      <TableCell>
        <Badge
          variant={isActive ? 'default' : 'secondary'}
          className={cn(
            'capitalize',
            isActive && 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
          )}
        >
          {subscription.status}
        </Badge>
      </TableCell>
      <TableCell className="text-muted-foreground">
        {subscription.qualityProfile?.name ?? 'Default'}
      </TableCell>
      <TableCell className="text-muted-foreground">
        {subscription.lastSearchedAt
          ? formatTimeAgo(subscription.lastSearchedAt)
          : 'Never'}
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {isActive ? (
              <DropdownMenuItem onClick={() => onPause(subscription.id)}>
                <Pause className="mr-2 h-4 w-4" />
                Pause
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => onResume(subscription.id)}>
                <Play className="mr-2 h-4 w-4" />
                Resume
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onClick={() => onDelete(subscription.id)}
              className="text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}

export function SubscriptionsView(): JSX.Element {
  const [viewMode, setViewMode] = useState<ViewMode>('card')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(StatusFilter.ALL)
  const [typeFilter, setTypeFilter] = useState<TypeFilter>(TypeFilter.ALL)
  const [searchQuery, setSearchQuery] = useState('')
  const [detailDialogId, setDetailDialogId] = useState<number | null>(null)

  const { pauseSubscription, resumeSubscription, deleteSubscription } = useSubscriptionActions()

  const { data, isLoading } = useSubscriptions({
    status: statusFilter === StatusFilter.ALL ? undefined : statusFilter,
    limit: 100,
  })

  const subscriptions = data?.data ?? []

  const filteredSubscriptions = subscriptions.filter((sub) => {
    // Type filter
    if (typeFilter !== TypeFilter.ALL && sub.type !== typeFilter) {
      return false
    }
    // Search filter
    if (searchQuery) {
      const searchLower = searchQuery.toLowerCase()
      const name = sub.performer?.name ?? sub.studio?.name ?? ''
      return name.toLowerCase().includes(searchLower)
    }
    return true
  })

  const handlePause = (id: number): void => {
    pauseSubscription(id)
  }

  const handleResume = (id: number): void => {
    resumeSubscription(id)
  }

  const handleDelete = (id: number): void => {
    if (confirm('Are you sure you want to delete this subscription?')) {
      deleteSubscription(id)
    }
  }

  const handleOpenDetail = (id: number): void => {
    setDetailDialogId(id)
  }

  const handleCloseDetail = (): void => {
    setDetailDialogId(null)
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Subscriptions</h1>
        <p className="text-muted-foreground mt-1">
          Manage your performer and studio subscriptions
        </p>
      </div>

      {/* Filters Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search subscriptions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Status Tabs */}
        <Tabs
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as StatusFilter)}
        >
          <TabsList>
            <TabsTrigger value={StatusFilter.ALL}>All</TabsTrigger>
            <TabsTrigger value={StatusFilter.ACTIVE}>Active</TabsTrigger>
            <TabsTrigger value={StatusFilter.PAUSED}>Paused</TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Type Tabs */}
        <Tabs
          value={typeFilter}
          onValueChange={(v) => setTypeFilter(v as TypeFilter)}
        >
          <TabsList>
            <TabsTrigger value={TypeFilter.ALL}>All Types</TabsTrigger>
            <TabsTrigger value={TypeFilter.PERFORMER}>Performers</TabsTrigger>
            <TabsTrigger value={TypeFilter.STUDIO}>Studios</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex gap-1 border rounded-lg p-1 ml-auto">
          <Button
            variant={viewMode === 'card' ? 'secondary' : 'ghost'}
            size="icon"
            className="h-8 w-8"
            onClick={() => setViewMode('card')}
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            variant={viewMode === 'table' ? 'secondary' : 'ghost'}
            size="icon"
            className="h-8 w-8"
            onClick={() => setViewMode('table')}
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="w-full aspect-[3/4]" />
              <div className="p-4 space-y-3">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
                <div className="flex gap-2 pt-3 border-t">
                  <Skeleton className="h-8 flex-1" />
                  <Skeleton className="h-8 w-8" />
                  <Skeleton className="h-8 w-16" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : filteredSubscriptions.length === 0 ? (
        <div className="text-center py-16 border rounded-xl bg-muted/5">
          <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <Star className="h-8 w-8 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground mb-4">
            {searchQuery || statusFilter !== StatusFilter.ALL || typeFilter !== TypeFilter.ALL
              ? 'No subscriptions match your filters'
              : 'No subscriptions yet'}
          </p>
          <Button variant="link" asChild>
            <Link href="/search">Find performers to subscribe</Link>
          </Button>
        </div>
      ) : viewMode === 'card' ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredSubscriptions.map((subscription) => (
            <SubscriptionCard
              key={subscription.id}
              subscription={subscription}
              onOpenDetail={handleOpenDetail}
              onPause={handlePause}
              onResume={handleResume}
              onDelete={handleDelete}
            />
          ))}
        </div>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Quality</TableHead>
                <TableHead>Last Searched</TableHead>
                <TableHead className="w-[70px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSubscriptions.map((subscription) => (
                <SubscriptionRow
                  key={subscription.id}
                  subscription={subscription}
                  onOpenDetail={handleOpenDetail}
                  onPause={handlePause}
                  onResume={handleResume}
                  onDelete={handleDelete}
                />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Detail Dialog */}
      {detailDialogId !== null && (
        <SubscriptionDetailDialog
          subscriptionId={detailDialogId}
          open={detailDialogId !== null}
          onOpenChange={(open) => {
            if (!open) handleCloseDetail()
          }}
        />
      )}
    </div>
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