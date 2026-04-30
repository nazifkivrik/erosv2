'use client'
import { useState, useEffect } from 'react'
import { useJobs, useTriggerJob, type JobStatus } from '@/hooks/use-jobs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Play, Clock, CheckCircle, Loader2, RefreshCw, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

function JobCard({
  job,
  onTrigger,
  isTriggering,
}: {
  job: JobStatus
  onTrigger: (jobId: string) => void
  isTriggering: boolean
}): JSX.Element {
  const isRunning = job.status === 'running'

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{job.name}</CardTitle>
          <Badge
            variant={
              job.status === 'running' ? 'default' : job.status === 'idle' ? 'secondary' : 'outline'
            }
          >
            {job.status}
          </Badge>
        </div>
        <CardDescription className="flex items-center gap-4">
          {job.lastRunAt && (
            <span className="flex items-center gap-1">
              <CheckCircle className="h-3 w-3" />
              Last run: {formatTimeAgo(job.lastRunAt)}
            </span>
          )}
          {job.nextRunAt && job.status === 'scheduled' && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              Next: {formatTimeAgo(job.nextRunAt)}
            </span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isRunning && job.progress > 0 && (
          <div className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span>Progress</span>
              <span>{Math.round(job.progress * 100)}%</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-primary transition-all" style={{ width: `${job.progress * 100}%` }} />
            </div>
          </div>
        )}
        {job.message && <p className="text-sm text-muted-foreground mb-3">{job.message}</p>}
        <Button size="sm" variant="outline" onClick={() => onTrigger(job.id)} disabled={isRunning || isTriggering}>
          {isRunning ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Play className="mr-2 h-4 w-4" />
          )}
          Run Now
        </Button>
      </CardContent>
    </Card>
  )
}

export function JobsView(): JSX.Element {
  const { data, isLoading, refetch, isRefetching } = useJobs()
  const [triggeringJobId, setTriggeringJobId] = useState<string | null>(null)

  // Polling every 5 seconds for job status updates
  useEffect(() => {
    const interval = setInterval(() => {
      refetch()
    }, 5000)
    return () => clearInterval(interval)
  }, [refetch])

  const handleTrigger = async (jobId: string) => {
    setTriggeringJobId(jobId)
    try {
      // Using the trigger job mutation
      const response = await fetch(`/api/jobs/${jobId}/trigger`, { method: 'POST' })
      if (response.ok) {
        toast.success('Job triggered — running in background')
        refetch()
      } else {
        toast.error('Failed to trigger job')
      }
    } catch {
      toast.error('Failed to trigger job')
    } finally {
      setTriggeringJobId(null)
    }
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Jobs</h1>
            <p className="text-muted-foreground">Background job management</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  const jobs = data?.data ?? []

  // Job status overview counts
  const runningJobs = jobs.filter((j) => j.status === 'running')
  const scheduledJobs = jobs.filter((j) => j.status === 'scheduled')
  const idleJobs = jobs.filter((j) => j.status === 'idle')

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Jobs</h1>
          <p className="text-muted-foreground">Manage background jobs and scheduled tasks</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isRefetching}>
            <RefreshCw className={cn('h-4 w-4', isRefetching && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {/* Status Overview Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Running</CardTitle>
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{runningJobs.length}</div>
            <p className="text-xs text-muted-foreground">
              {runningJobs.length === 1 ? 'job active' : 'jobs active'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Scheduled</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{scheduledJobs.length}</div>
            <p className="text-xs text-muted-foreground">
              {scheduledJobs.length === 1 ? 'job scheduled' : 'jobs scheduled'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Idle</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{idleJobs.length}</div>
            <p className="text-xs text-muted-foreground">
              {idleJobs.length === 1 ? 'job available' : 'jobs available'}
            </p>
          </CardContent>
        </Card>
      </div>

      {jobs.length === 0 ? (
        <div className="text-center py-12">
          <Zap className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No jobs configured</p>
        </div>
      ) : (
        <div className="space-y-6">
          {runningJobs.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin" />
                Running
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {runningJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    onTrigger={handleTrigger}
                    isTriggering={triggeringJobId === job.id}
                  />
                ))}
              </div>
            </div>
          )}

          {scheduledJobs.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Scheduled
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {scheduledJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    onTrigger={handleTrigger}
                    isTriggering={triggeringJobId === job.id}
                  />
                ))}
              </div>
            </div>
          )}

          {idleJobs.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <CheckCircle className="h-5 w-5" />
                Idle
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {idleJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    onTrigger={handleTrigger}
                    isTriggering={triggeringJobId === job.id}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <p className="text-xs text-muted-foreground text-center">
        Auto-refreshing every 5 seconds
      </p>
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
