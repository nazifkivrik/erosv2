'use client'
import { useState } from 'react'
import { useSettings, useUpdateSettings } from '@/hooks/use-settings'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { Save } from 'lucide-react'

interface GeneralSettings {
  appName: string
  dataPath: string
  tempPath: string
  logLevel: string
}

export function GeneralTab(): JSX.Element {
  const { data, isLoading } = useSettings()
  const updateSettings = useUpdateSettings()
  const [saving, setSaving] = useState(false)

  const [formData, setFormData] = useState<GeneralSettings>({
    appName: '',
    dataPath: '',
    tempPath: '',
    logLevel: 'info',
  })

  // Update form when data loads
  if (data?.data && formData.appName === '') {
    setFormData({
      appName: data.data.appName ?? 'Eros',
      dataPath: data.data.dataPath ?? '/data',
      tempPath: data.data.tempPath ?? '/tmp',
      logLevel: data.data.logLevel ?? 'info',
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateSettings.mutateAsync(formData)
      toast.success('Settings saved')
    } catch {
      toast.error('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  if (isLoading) {
    return (
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>General Settings</CardTitle>
          <CardDescription>Application-wide configuration</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>General Settings</CardTitle>
        <CardDescription>Application-wide configuration</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="appName">Application Name</Label>
            <Input
              id="appName"
              value={formData.appName}
              onChange={(e) => setFormData({ ...formData, appName: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="dataPath">Data Path</Label>
            <Input
              id="dataPath"
              value={formData.dataPath}
              onChange={(e) => setFormData({ ...formData, dataPath: e.target.value })}
              placeholder="/data"
            />
            <p className="text-xs text-muted-foreground">
              Where Eros stores its database, configs, and organized media
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="tempPath">Temp Path</Label>
            <Input
              id="tempPath"
              value={formData.tempPath}
              onChange={(e) => setFormData({ ...formData, tempPath: e.target.value })}
              placeholder="/tmp"
            />
            <p className="text-xs text-muted-foreground">
              Temporary directory for downloads and processing
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="logLevel">Logging Mode</Label>
            <Select
              value={formData.logLevel}
              onValueChange={(v: string) => setFormData({ ...formData, logLevel: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="info">Info — Standard logging</SelectItem>
                <SelectItem value="debug">Debug — Detailed logging</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Debug mode provides detailed logs for search results, torrent selection, and filtering
            </p>
          </div>

          <Button type="submit" disabled={saving}>
            {saving && <Save className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
