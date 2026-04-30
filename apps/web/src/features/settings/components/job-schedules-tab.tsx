'use client'
import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { useJobs } from '@/hooks/use-jobs'
import { useSettings } from '@/hooks/use-settings'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Clock, Pencil, X, Check, Calendar, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import { parseExpression } from 'cron-parser'

const JOB_NAME_MAP: Record<string, string> = {
  'subscription-search': 'Subscription Search',
  'torrent-monitor': 'Torrent Monitor',
  'metadata-refresh': 'Metadata Refresh',
  'cleanup': 'Cleanup',
}

const JOB_TO_CRON_KEY: Record<string, string> = {
  'subscription-search': 'subscriptionSearchCron',
  'torrent-monitor': 'torrentMonitorCron',
  'metadata-refresh': 'metadataRefreshCron',
  'cleanup': 'cleanupCron',
}

const DEFAULT_CRONS: Record<string, string> = {
  'subscription-search': '0 */6 * * *',
  'torrent-monitor': '*/1 * * * *',
  'metadata-refresh': '0 3 * * *',
  'cleanup': '0 0 * * 0',
}

interface SchedulePreset {
  label: string
  cron: string
  description: string
}

const SCHEDULE_PRESETS: SchedulePreset[] = [
  { label: 'Every minute', cron: '*/1 * * * *', description: 'Runs every minute' },
  { label: 'Every 5 minutes', cron: '*/5 * * * *', description: 'Runs every 5 minutes' },
  { label: 'Every 15 minutes', cron: '*/15 * * * *', description: 'Runs every 15 minutes' },
  { label: 'Every 30 minutes', cron: '*/30 * * * *', description: 'Runs every 30 minutes' },
  { label: 'Every hour', cron: '0 * * * *', description: 'Runs at the start of every hour' },
  { label: 'Every 6 hours', cron: '0 */6 * * *', description: 'Runs every 6 hours' },
  { label: 'Every 12 hours', cron: '0 */12 * * *', description: 'Runs every 12 hours' },
  { label: 'Daily at midnight', cron: '0 0 * * *', description: 'Runs daily at 00:00' },
  { label: 'Daily at 3:00 AM', cron: '0 3 * * *', description: 'Runs daily at 03:00' },
  { label: 'Weekly on Sunday', cron: '0 0 * * 0', description: 'Runs every Sunday at midnight' },
]

function formatRelativeTime(timestamp: number | null, future = false): string {
  if (!timestamp) return 'Never'
  const now = Date.now()
  const diff = Math.abs(timestamp - now)
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (future) {
    if (minutes < 60) return `in ${minutes}m`
    if (hours < 24) return `in ${hours}h`
    return `in ${days}d`
  }

  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  return `${days}d ago`
}

function cronToHumanReadable(cronExpr: string): string {
  const parts = cronExpr.trim().split(/\s+/)
  if (parts.length !== 5) return cronExpr
  const [minute, hour, dom, month, dow] = parts as [string, string, string, string, string]

  if (minute.startsWith('*/') && hour === '*' && dom === '*' && month === '*' && dow === '*') {
    const interval = minute.slice(2)
    return interval === '1' ? 'Every minute' : `Every ${interval} minutes`
  }
  if (minute === '0' && hour.startsWith('*/') && dom === '*' && month === '*' && dow === '*') {
    const interval = hour.slice(2)
    return `Every ${interval} hours`
  }
  if (minute === '0' && !hour.includes('*') && !hour.includes('/') && dom === '*' && month === '*' && dow === '*') {
    return `Daily at ${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`
  }
  if (minute === '0' && hour === '0' && dom === '*' && month === '*' && dow !== '*') {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    const dayNum = parseInt(dow, 10)
    if (!isNaN(dayNum) && dayNum >= 0 && dayNum <= 6) return `Weekly on ${days[dayNum]}`
  }
  return cronExpr
}

function validateCron(expr: string): string | null {
  const parts = expr.trim().split(/\s+/)
  if (parts.length !== 5) return 'Cron expression must have exactly 5 fields'
  const validField = /^(\*|\d+|\d+-\d+|\*\/\d+|\d+(,\d+)*)$/
  for (const part of parts) {
    if (!validField.test(part)) return `Invalid field: ${part}`
  }
  return null
}

function getNextRunTimes(cronExpr: string, count = 3): Date[] {
  try {
    const interval = parseExpression(cronExpr)
    const times: Date[] = []
    for (let i = 0; i < count; i++) {
      const next = interval.next()
      times.push(next.toDate())
    }
    return times
  } catch {
    return []
  }
}

function formatNextRunDate(date: Date): string {
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function findPresetByCron(cron: string): SchedulePreset | null {
  return SCHEDULE_PRESETS.find(p => p.cron === cron) ?? null
}

type EditMode = 'preset' | 'custom'

interface EditingState {
  jobName: string
  mode: EditMode
  presetCron: string
  customCron: string
  customError: string | null
}

export function JobSchedulesTab(): JSX.Element {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useJobs()
  const { data: settingsData } = useSettings()

  const [editingState, setEditingState] = useState<EditingState | null>(null)

  const updateScheduleMutation = useMutation({
    mutationFn: ({ jobName, cron }: { jobName: string; cron: string }) =>
      api.put(`/api/jobs/${jobName}/schedule`, { cron }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
      queryClient.invalidateQueries({ queryKey: ['settings'] })
      toast.success('Schedule updated')
      setEditingState(null)
    },
    onError: (err) => {
      toast.error(`Failed to update schedule: ${err instanceof Error ? err.message : 'Unknown error'}`)
    },
  })

  const startMutation = useMutation({
    mutationFn: (jobName: string) =>
      api.post(`/api/jobs/${jobName}/start`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
      toast.success('Job started')
    },
    onError: (err) => {
      toast.error(`Failed to start job: ${err instanceof Error ? err.message : 'Unknown error'}`)
    },
  })

  const stopMutation = useMutation({
    mutationFn: (jobName: string) =>
      api.post(`/api/jobs/${jobName}/stop`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
      toast.success('Job stopped')
    },
    onError: (err) => {
      toast.error(`Failed to stop job: ${err instanceof Error ? err.message : 'Unknown error'}`)
    },
  })

  const handleToggle = (jobName: string, currentStatus: string) => {
    if (currentStatus === 'scheduled') {
      stopMutation.mutate(jobName)
    } else {
      startMutation.mutate(jobName)
    }
  }

  const handleEditStart = (jobName: string, currentCron: string) => {
    const existingPreset = findPresetByCron(currentCron)
    setEditingState({
      jobName,
      mode: existingPreset ? 'preset' : 'custom',
      presetCron: existingPreset ? existingPreset.cron : SCHEDULE_PRESETS[0]?.cron ?? '*/5 * * * *',
      customCron: currentCron,
      customError: null,
    })
  }

  const handleEditCancel = () => {
    setEditingState(null)
  }

  const handleModeToggle = () => {
    if (!editingState) return
    const newMode: EditMode = editingState.mode === 'preset' ? 'custom' : 'preset'
    // When switching from custom to preset, try to match the current custom cron to a preset
    if (newMode === 'preset') {
      const matchedPreset = findPresetByCron(editingState.customCron)
      setEditingState({
        ...editingState,
        mode: 'preset',
        presetCron: matchedPreset ? matchedPreset.cron : SCHEDULE_PRESETS[0]?.cron ?? '*/5 * * * *',
        customError: null,
      })
    } else {
      // When switching from preset to custom, use the preset's current cron value
      setEditingState({
        ...editingState,
        mode: 'custom',
        customCron: editingState.presetCron,
        customError: null,
      })
    }
  }

  const handlePresetChange = (cron: string) => {
    if (!editingState) return
    setEditingState({
      ...editingState,
      presetCron: cron,
    })
  }

  const handleCustomCronChange = (value: string) => {
    if (!editingState) return
    const error = value.trim() ? validateCron(value) : null
    setEditingState({
      ...editingState,
      customCron: value,
      customError: error,
    })
  }

  const handleEditSave = () => {
    if (!editingState) return

    const cronToSave = editingState.mode === 'preset'
      ? editingState.presetCron
      : editingState.customCron

    if (editingState.mode === 'custom') {
      const error = validateCron(editingState.customCron)
      if (error) {
        setEditingState({ ...editingState, customError: error })
        return
      }
    }

    updateScheduleMutation.mutate({ jobName: editingState.jobName, cron: cronToSave })
  }

  const getCronForJob = (jobName: string): string => {
    const settings = settingsData?.data ?? {}
    const cronKey = JOB_TO_CRON_KEY[jobName]
    const cronValue = cronKey ? (settings as Record<string, string>)[cronKey] : undefined
    if (cronValue) {
      return cronValue
    }
    return DEFAULT_CRONS[jobName] ?? '*/1 * * * *'
  }

  const getCurrentCronForEditing = (): string => {
    if (!editingState) return ''
    return editingState.mode === 'preset' ? editingState.presetCron : editingState.customCron
  }

  const nextRunTimes = useMemo(() => {
    if (!editingState) return []
    const cron = getCurrentCronForEditing()
    if (!cron) return []
    return getNextRunTimes(cron, 3)
  }, [editingState])

  if (error) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="pt-6">
            <p className="text-destructive">Failed to load jobs: {error.message}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const jobs = data?.data ?? []

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Job Schedules</CardTitle>
          <CardDescription>Manage automated background jobs</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[100px]">Enabled</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Run</TableHead>
                <TableHead>Next Run</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-5 w-10" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                  </TableRow>
                ))
              ) : jobs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    No jobs configured
                  </TableCell>
                </TableRow>
              ) : (
                jobs.map((job) => {
                  const jobKey = job.id
                  const displayName = JOB_NAME_MAP[jobKey] ?? job.name
                  const isScheduled = job.status === 'scheduled'
                  const isRunning = job.status === 'running'
                  const cronExpr = getCronForJob(jobKey)
                  const humanReadable = cronToHumanReadable(cronExpr)
                  const nextRunTime = isScheduled ? job.nextRunAt : null

                  const isEditing = editingState?.jobName === jobKey
                  const currentCron = isEditing
                    ? (editingState.mode === 'preset' ? editingState.presetCron : editingState.customCron)
                    : cronExpr

                  return (
                    <TableRow key={job.id}>
                      <TableCell>
                        <Switch
                          checked={isScheduled}
                          disabled={isRunning || startMutation.isPending || stopMutation.isPending}
                          onCheckedChange={() => handleToggle(jobKey, job.status)}
                        />
                      </TableCell>
                      <TableCell className="font-medium">{displayName}</TableCell>
                      <TableCell>
                        {isEditing ? (
                          <div className="flex flex-col gap-3 min-w-[320px]">
                            {/* Mode Toggle */}
                            <div className="flex items-center gap-2">
                              <Badge
                                variant={editingState.mode === 'preset' ? 'default' : 'outline'}
                                className="cursor-pointer select-none"
                                onClick={() => editingState.mode !== 'preset' && handleModeToggle()}
                              >
                                Preset
                              </Badge>
                              <Badge
                                variant={editingState.mode === 'custom' ? 'default' : 'outline'}
                                className="cursor-pointer select-none"
                                onClick={() => editingState.mode !== 'custom' && handleModeToggle()}
                              >
                                Custom
                              </Badge>
                            </div>

                            {/* Preset Mode */}
                            {editingState.mode === 'preset' && (
                              <Select
                                value={editingState.presetCron}
                                onValueChange={handlePresetChange}
                              >
                                <SelectTrigger className="h-8">
                                  <SelectValue placeholder="Select a schedule" />
                                </SelectTrigger>
                                <SelectContent>
                                  {SCHEDULE_PRESETS.map((preset) => (
                                    <SelectItem key={preset.cron} value={preset.cron}>
                                      <div className="flex flex-col">
                                        <span>{preset.label}</span>
                                        <span className="text-xs text-muted-foreground">
                                          {preset.description}
                                        </span>
                                      </div>
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}

                            {/* Custom Mode */}
                            {editingState.mode === 'custom' && (
                              <div className="flex flex-col gap-2">
                                <Input
                                  value={editingState.customCron}
                                  onChange={(e) => handleCustomCronChange(e.target.value)}
                                  className="h-8 text-xs font-mono"
                                  placeholder="* * * * *"
                                />
                                {editingState.customError && (
                                  <p className="text-xs text-destructive">{editingState.customError}</p>
                                )}
                              </div>
                            )}

                            {/* Human-readable preview */}
                            <div className="flex flex-col gap-1 p-2 bg-muted/50 rounded-md">
                              <span className="text-sm font-medium">
                                {cronToHumanReadable(currentCron)}
                              </span>
                              <code className="text-xs text-muted-foreground">{currentCron}</code>
                            </div>

                            {/* Next 3 run times */}
                            {nextRunTimes.length > 0 && (
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Calendar className="h-3 w-3" />
                                  <span>Next runs:</span>
                                </div>
                                <div className="flex flex-col gap-0.5 pl-4">
                                  {nextRunTimes.map((runTime, i) => (
                                    <div key={i} className="flex items-center gap-1 text-xs">
                                      <ChevronRight className="h-3 w-3 text-muted-foreground" />
                                      <span>{formatNextRunDate(runTime)}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Action buttons */}
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={handleEditSave}
                                disabled={
                                  updateScheduleMutation.isPending ||
                                  (editingState.mode === 'custom' && !!editingState.customError)
                                }
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={handleEditCancel}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <div className="flex flex-col">
                              <span className="text-sm">{humanReadable}</span>
                              <code className="text-xs text-muted-foreground">{cronExpr}</code>
                            </div>
                            {isScheduled && (
                              <button
                                onClick={() => handleEditStart(jobKey, cronExpr)}
                                className="ml-2 p-1 hover:bg-muted rounded"
                                title="Edit schedule"
                              >
                                <Pencil className="h-3 w-3 text-muted-foreground" />
                              </button>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {isRunning ? (
                          <span className="flex items-center gap-1.5 text-green-600">
                            <span className="h-2 w-2 rounded-full bg-green-600 animate-pulse" />
                            Running
                          </span>
                        ) : isScheduled ? (
                          <span className="text-muted-foreground">Scheduled</span>
                        ) : (
                          <span className="text-muted-foreground">Idle</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatRelativeTime(job.lastRunAt, false)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {isScheduled && nextRunTime ? formatRelativeTime(nextRunTime, true) : '—'}
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
