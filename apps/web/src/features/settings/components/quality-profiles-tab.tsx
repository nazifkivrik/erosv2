'use client'
import { useState } from 'react'
import {
  useQualityProfiles,
  useCreateQualityProfile,
  useUpdateQualityProfile,
  useDeleteQualityProfile,
} from '@/hooks/use-settings'
import type { QualityProfile, CreateQualityProfile, QualityPreference } from '@repo/shared-types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Plus, Edit, Trash2, Star, Copy, Info } from 'lucide-react'
import { toast } from 'sonner'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ApiResponse } from '@repo/shared-types'
import { api } from '@/lib/api-client'

const QUALITY_OPTIONS = ['2160p', '1080p', '720p', '480p', 'any'] as const
const SOURCE_OPTIONS = ['bluray', 'webdl', 'webrip', 'hdtv', 'dvd', 'any'] as const

const QUALITY_ORDER: Record<string, number> = { '2160p': 0, '1080p': 1, '720p': 2, '480p': 3, 'any': 4 }
const SOURCE_ORDER: Record<string, number> = { bluray: 0, webdl: 1, webrip: 2, hdtv: 3, dvd: 4, any: 5 }

function sortPreferences(prefs: QualityPreference[]): QualityPreference[] {
  return [...prefs]
    .sort((a, b) => {
      const qDiff = (QUALITY_ORDER[a.quality] ?? 99) - (QUALITY_ORDER[b.quality] ?? 99)
      if (qDiff !== 0) return qDiff
      return (SOURCE_ORDER[a.source] ?? 99) - (SOURCE_ORDER[b.source] ?? 99)
    })
    .map((p, i) => ({ ...p, priority: i + 1 }))
}

function QualityPreferenceRow({
  pref,
  index,
  onUpdate,
  onDelete,
}: {
  pref: QualityPreference
  index: number
  onUpdate: (updated: QualityPreference) => void
  onDelete: () => void
}): JSX.Element {
  return (
    <div className="grid grid-cols-[auto_1fr_1fr_1fr_1fr_auto] gap-2 items-center py-1.5 border-b last:border-0">
      <Badge variant="outline" className="w-8 justify-center text-xs h-7">
        {index + 1}
      </Badge>

      <Select value={pref.quality} onValueChange={(v: string) => onUpdate({ ...pref, quality: v })}>
        <SelectTrigger className="h-8">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {QUALITY_OPTIONS.map((q) => (
            <SelectItem key={q} value={q}>
              {q}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={pref.source} onValueChange={(v: string) => onUpdate({ ...pref, source: v })}>
        <SelectTrigger className="h-8">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SOURCE_OPTIONS.map((s) => (
            <SelectItem key={s} value={s}>
              {s}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Input
        type="number"
        min={0}
        className="h-8"
        placeholder="Seeds"
        value={pref.minSeeders}
        onChange={(e) => onUpdate({ ...pref, minSeeders: parseInt(e.target.value) || 0 })}
      />

      <Input
        type="number"
        min={1}
        className="h-8"
        placeholder="Max GB"
        value={pref.maxSizeGB}
        onChange={(e) => onUpdate({ ...pref, maxSizeGB: parseInt(e.target.value) || 50 })}
      />

      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onDelete}>
        <Trash2 className="h-4 w-4 text-destructive" />
      </Button>
    </div>
  )
}

function QualityProfileForm({
  existing,
  onSuccess,
}: {
  existing?: QualityProfile
  onSuccess: () => void
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const [formData, setFormData] = useState({
    name: existing?.name ?? '',
    isDefault: existing?.isDefault ?? false,
  })
  const [preferences, setPreferences] = useState<QualityPreference[]>(
    existing?.preferences ?? [
      { quality: '1080p', source: 'webdl', minSeeders: 1, maxSizeGB: 20, priority: 1 },
    ]
  )

  const createProfile = useCreateQualityProfile()
  const updateProfile = useUpdateProfile(existing?.id ?? 0)

  const addPreference = () => {
    const newPref: QualityPreference = {
      quality: '1080p',
      source: 'any',
      minSeeders: 1,
      maxSizeGB: 50,
      priority: preferences.length + 1,
    }
    setPreferences(sortPreferences([...preferences, newPref]))
  }

  const updatePreference = (index: number, updated: QualityPreference) => {
    const newPrefs = [...preferences]
    newPrefs[index] = updated
    setPreferences(sortPreferences(newPrefs))
  }

  const deletePreference = (index: number) => {
    const newPrefs = preferences.filter((_, i) => i !== index)
    setPreferences(sortPreferences(newPrefs))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (preferences.length === 0) {
      toast.error('At least one preference is required')
      return
    }

    const action = existing
      ? updateProfile.mutateAsync({ name: formData.name, preferences, isDefault: formData.isDefault })
      : createProfile.mutateAsync({ name: formData.name, preferences })

    action
      .then(() => {
        toast.success(existing ? 'Profile updated' : 'Profile created')
        setOpen(false)
        onSuccess()
      })
      .catch(() => {
        toast.error('Operation failed')
      })
  }

  const duplicateProfile = () => {
    setFormData({ ...formData, name: `${formData.name} (Copy)` })
    setPreferences(preferences.map((p) => ({ ...p })))
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {existing ? (
          <Button variant="ghost" size="icon">
            <Edit className="h-4 w-4" />
          </Button>
        ) : (
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            Add Profile
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{existing ? 'Edit Quality Profile' : 'Create Quality Profile'}</DialogTitle>
          <DialogDescription>Configure quality preferences for downloads</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-2 flex-1">
              <Label htmlFor="profile-name">Profile Name</Label>
              <Input
                id="profile-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., HD Preferred"
                required
              />
            </div>
            {existing && (
              <div className="flex items-center gap-2 ml-4">
                <Label>Default</Label>
                <Switch
                  checked={formData.isDefault}
                  onCheckedChange={(checked) => setFormData({ ...formData, isDefault: checked })}
                />
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Preferences</Label>
              <Button type="button" variant="outline" size="sm" onClick={addPreference}>
                <Plus className="mr-2 h-4 w-4" />
                Add Preference
              </Button>
            </div>

            <div className="border rounded-lg p-3 space-y-3">
              <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/50 rounded-md p-2">
                <Info className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                <div className="space-y-1">
                  <p><span className="font-medium text-foreground">Quality:</span> Video resolution (higher = better quality, larger files)</p>
                  <p><span className="font-medium text-foreground">Source:</span> Release origin (Blu-ray &gt; Web-DL &gt; WebRip &gt; HDTV &gt; DVD)</p>
                  <p><span className="font-medium text-foreground">Min Seeds:</span> Minimum seeders required (more = faster downloads)</p>
                  <p><span className="font-medium text-foreground">Max Size:</span> Maximum file size in GB (prevents huge downloads)</p>
                </div>
              </div>

              {preferences.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No preferences added. Click &quot;Add Preference&quot; to start.
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-[auto_1fr_1fr_1fr_1fr_auto] gap-2 items-center pb-2 border-b">
                    <span className="text-xs text-muted-foreground">#</span>
                    <span className="text-xs text-muted-foreground">Quality</span>
                    <span className="text-xs text-muted-foreground">Source</span>
                    <span className="text-xs text-muted-foreground">Min Seeds</span>
                    <span className="text-xs text-muted-foreground">Max Size</span>
                    <span />
                  </div>
                  {preferences.map((pref, index) => (
                    <QualityPreferenceRow
                      key={index}
                      pref={pref}
                      index={index}
                      onUpdate={(updated) => updatePreference(index, updated)}
                      onDelete={() => deletePreference(index)}
                    />
                  ))}
                </>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            {existing && (
              <Button type="button" variant="outline" onClick={duplicateProfile}>
                <Copy className="mr-2 h-4 w-4" />
                Duplicate
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createProfile.isPending || updateProfile.isPending}>
              {existing ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// Helper hook for update with proper typing
function useUpdateProfile(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { name?: string; preferences?: QualityPreference[]; isDefault?: boolean }) =>
      api.put<ApiResponse<QualityProfile>>(`/api/quality-profiles/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quality-profiles'] })
    },
  })
}

export function QualityProfilesTab(): JSX.Element {
  const { data: profiles, isLoading } = useQualityProfiles()
  const deleteProfile = useDeleteQualityProfile(0)

  const handleDelete = (id: number) => {
    if (confirm('Are you sure you want to delete this quality profile?')) {
      deleteProfile.mutate(
        { id } as unknown as undefined,
        {
          onSuccess: () => toast.success('Profile deleted'),
          onError: () => toast.error('Failed to delete profile'),
        }
      )
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <QualityProfileForm onSuccess={() => {}} />
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : profiles?.data && profiles.data.length > 0 ? (
        <div className="grid gap-4">
          {profiles.data.map((profile) => (
            <Card key={profile.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-lg">{profile.name}</CardTitle>
                    {profile.isDefault && (
                      <Badge>
                        <Star className="mr-1 h-3 w-3" />
                        Default
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <QualityProfileForm existing={profile} onSuccess={() => {}} />
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(profile.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground mb-3">
                  {profile.preferences.length} preference{profile.preferences.length !== 1 ? 's' : ''}
                </div>
                <div className="flex flex-wrap gap-2">
                  {profile.preferences.slice(0, 5).map((pref, index) => (
                    <Badge key={index} variant="secondary">
                      {pref.quality} / {pref.source}
                    </Badge>
                  ))}
                  {profile.preferences.length > 5 && (
                    <Badge variant="outline">+{profile.preferences.length - 5} more</Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="text-center py-12">
            <Star className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No quality profiles configured</p>
            <p className="text-sm text-muted-foreground mt-1">
              Create a profile to define download quality preferences
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}