'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { Save, Trash2, FolderSync } from 'lucide-react'

interface FileManagementSettings {
  autoDeleteTempFiles: boolean
  autoDeleteIncomplete: boolean
  tempFileRetentionDays: number
  renameMetadataFiles: boolean
  metadataRenamePattern: string
  organizeFolderStructure: boolean
  folderStructure: string
  createSubdirs: boolean
  sanitizeFilenames: boolean
  preserveOriginalFiles: boolean
}

export function FileManagementTab(): JSX.Element {
  const [settings, setSettings] = useState<FileManagementSettings>({
    autoDeleteTempFiles: true,
    autoDeleteIncomplete: false,
    tempFileRetentionDays: 7,
    renameMetadataFiles: true,
    metadataRenamePattern: '{title} ({year}) [{resolution}]',
    organizeFolderStructure: true,
    folderStructure: '/{studio}/{title}',
    createSubdirs: true,
    sanitizeFilenames: true,
    preserveOriginalFiles: true,
  })
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 500))
    toast.success('File management settings saved')
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center gap-3">
          <FolderSync className="h-5 w-5" />
          <div>
            <CardTitle>File Management</CardTitle>
            <CardDescription>
              Configure file handling, deletion, and organization
            </CardDescription>
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cleanup Behavior</CardTitle>
          <CardDescription>Configure automatic file cleanup</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Auto-Delete Temp Files</Label>
              <p className="text-sm text-muted-foreground">
                Delete temporary files after download completes
              </p>
            </div>
            <Switch
              checked={settings.autoDeleteTempFiles}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, autoDeleteTempFiles: checked })}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Auto-Delete Incomplete</Label>
              <p className="text-sm text-muted-foreground">
                Delete incomplete downloads after max retries
              </p>
            </div>
            <Switch
              checked={settings.autoDeleteIncomplete}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, autoDeleteIncomplete: checked })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="retention">Temp File Retention (days)</Label>
            <Input
              id="retention"
              type="number"
              min={1}
              max={90}
              value={settings.tempFileRetentionDays}
              onChange={(e) => setSettings({ ...settings, tempFileRetentionDays: parseInt(e.target.value) || 7 })}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Metadata Renaming</CardTitle>
          <CardDescription>
            Configure how metadata files are renamed and organized
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Rename Metadata Files</Label>
              <p className="text-sm text-muted-foreground">
                Automatically rename NFO and related files
              </p>
            </div>
            <Switch
              checked={settings.renameMetadataFiles}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, renameMetadataFiles: checked })}
            />
          </div>

          {settings.renameMetadataFiles && (
            <div className="space-y-2">
              <Label htmlFor="pattern">Rename Pattern</Label>
              <Input
                id="pattern"
                value={settings.metadataRenamePattern}
                onChange={(e) => setSettings({ ...settings, metadataRenamePattern: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Variables: {'{title}'}, {'{year}'}, {'{resolution}'}, {'{studio}'}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Sanitize Filenames</Label>
              <p className="text-sm text-muted-foreground">
                Remove illegal characters from filenames
              </p>
            </div>
            <Switch
              checked={settings.sanitizeFilenames}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, sanitizeFilenames: checked })}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Preserve Original Files</Label>
              <p className="text-sm text-muted-foreground">
                Keep original files in addition to renamed copies
              </p>
            </div>
            <Switch
              checked={settings.preserveOriginalFiles}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, preserveOriginalFiles: checked })}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Folder Organization</CardTitle>
          <CardDescription>Configure media folder structure</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Organize Folder Structure</Label>
              <p className="text-sm text-muted-foreground">
                Create and maintain organized folder structure
              </p>
            </div>
            <Switch
              checked={settings.organizeFolderStructure}
              onCheckedChange={(checked: boolean) => setSettings({ ...settings, organizeFolderStructure: checked })}
            />
          </div>

          {settings.organizeFolderStructure && (
            <>
              <div className="space-y-2">
                <Label htmlFor="folderStruct">Folder Structure</Label>
                <Input
                  id="folderStruct"
                  value={settings.folderStructure}
                  onChange={(e) => setSettings({ ...settings, folderStructure: e.target.value })}
                />
                <p className="text-xs text-muted-foreground">
                  Variables: {'{studio}'}, {'{title}'}, {'{year}'}, {'{performer}'}
                </p>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Create Subdirectories</Label>
                  <p className="text-sm text-muted-foreground">
                    Create subdirectories for scenes, images, etc.
                  </p>
                </div>
              <Switch
                checked={settings.createSubdirs}
                onCheckedChange={(checked: boolean) => setSettings({ ...settings, createSubdirs: checked })}
              />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={saving}>
        {saving && <Save className="mr-2 h-4 w-4 animate-spin" />}
        Save Settings
      </Button>
    </div>
  )
}
