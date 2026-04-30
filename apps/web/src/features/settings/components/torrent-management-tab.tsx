'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { toast } from 'sonner'
import { Save } from 'lucide-react'

interface TorrentManagementSettings {
  autoPauseEnabled: boolean
  autoPauseOnDiskFull: boolean
  autoPauseOnNetworkLoss: boolean
  maxRetries: number
  retryDelaySeconds: number
  seedRatio: number
  seedTimeMinutes: number
  autoManageEnabled: boolean
  sequentialDownload: boolean
  firstLastPiecePriority: boolean
}

export function TorrentManagementTab(): JSX.Element {
  const [settings, setSettings] = useState<TorrentManagementSettings>({
    autoPauseEnabled: true,
    autoPauseOnDiskFull: true,
    autoPauseOnNetworkLoss: true,
    maxRetries: 3,
    retryDelaySeconds: 300,
    seedRatio: 1.0,
    seedTimeMinutes: 10080,
    autoManageEnabled: true,
    sequentialDownload: false,
    firstLastPiecePriority: true,
  })
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 500))
    toast.success('Torrent management settings saved')
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Auto Pause Rules</CardTitle>
          <CardDescription>Configure automatic pause behavior for downloads</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Enable Auto Pause</Label>
              <p className="text-sm text-muted-foreground">
                Automatically pause downloads based on rules
              </p>
            </div>
            <Switch
              checked={settings.autoPauseEnabled}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, autoPauseEnabled: checked })}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Pause on Disk Full</Label>
              <p className="text-sm text-muted-foreground">
                Pause when disk space is critically low
              </p>
            </div>
            <Switch
              checked={settings.autoPauseOnDiskFull}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, autoPauseOnDiskFull: checked })}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Pause on Network Loss</Label>
              <p className="text-sm text-muted-foreground">
                Pause when network connection is lost
              </p>
            </div>
            <Switch
              checked={settings.autoPauseOnNetworkLoss}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, autoPauseOnNetworkLoss: checked })}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Retry Settings</CardTitle>
          <CardDescription>Configure automatic retry behavior for failed downloads</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="maxRetries">Max Retries</Label>
              <Input
                id="maxRetries"
                type="number"
                min={0}
                max={10}
                value={settings.maxRetries}
                onChange={(e) => setSettings({ ...settings, maxRetries: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="retryDelay">Retry Delay (seconds)</Label>
              <Input
                id="retryDelay"
                type="number"
                min={60}
                max={3600}
                value={settings.retryDelaySeconds}
                onChange={(e) => setSettings({ ...settings, retryDelaySeconds: parseInt(e.target.value) || 60 })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Seeding Rules</CardTitle>
          <CardDescription>Configure when to stop seeding completed downloads</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="seedRatio">Seed Ratio (0 = unlimited)</Label>
              <Input
                id="seedRatio"
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={settings.seedRatio}
                onChange={(e) => setSettings({ ...settings, seedRatio: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="seedTime">Seed Time (minutes)</Label>
              <Input
                id="seedTime"
                type="number"
                min={0}
                max={100000}
                value={settings.seedTimeMinutes}
                onChange={(e) => setSettings({ ...settings, seedTimeMinutes: parseInt(e.target.value) || 0 })}
              />
              <p className="text-xs text-muted-foreground">
                10080 minutes = 1 week
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Download Options</CardTitle>
          <CardDescription>Advanced torrent download options</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Auto Management</Label>
              <p className="text-sm text-muted-foreground">
                Automatically manage torrent queue and priorities
              </p>
            </div>
            <Switch
              checked={settings.autoManageEnabled}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, autoManageEnabled: checked })}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Sequential Download</Label>
              <p className="text-sm text-muted-foreground">
                Download files in sequential order
              </p>
            </div>
            <Switch
              checked={settings.sequentialDownload}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, sequentialDownload: checked })}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>First/Last Piece Priority</Label>
              <p className="text-sm text-muted-foreground">
                Prioritize first and last pieces for faster previews
              </p>
            </div>
            <Switch
              checked={settings.firstLastPiecePriority}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, firstLastPiecePriority: checked })}
            />
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={saving}>
        {saving && <Save className="mr-2 h-4 w-4 animate-spin" />}
        Save Settings
      </Button>
    </div>
  )
}
