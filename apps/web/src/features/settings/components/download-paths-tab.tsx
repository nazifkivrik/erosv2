'use client'
import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { Plus, Trash2, FolderOpen } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api-client'

interface DownloadPath {
  id: number
  name: string
  path: string
  type: string
  isActive: boolean
}

const DEFAULT_PATHS: DownloadPath[] = [
  { id: 1, name: 'Downloads', path: '/downloads', type: 'download', isActive: true },
  { id: 2, name: 'Scenes', path: '/media/scenes', type: 'scenes', isActive: true },
]

const TYPE_LABELS: Record<string, string> = {
  download: 'Download',
  scenes: 'Scenes',
  incomplete: 'Incomplete',
  custom: 'Custom',
}

export function DownloadPathsTab(): JSX.Element {
  const [paths, setPaths] = useState<DownloadPath[]>(DEFAULT_PATHS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState(false)
  const [newPath, setNewPath] = useState({ path: '', name: '', type: 'custom' })

  // Load paths from settings
  useEffect(() => {
    async function load() {
      try {
        const response = await api.get<{ success: boolean; data: Record<string, string> }>('/api/settings')
        const raw = response.data?.downloadPaths
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed) && parsed.length > 0) {
            setPaths(parsed)
          }
        }
      } catch {
        // Use defaults
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const savePaths = useCallback(async (updatedPaths: DownloadPath[]) => {
    setSaving(true)
    try {
      await api.put('/api/settings', { downloadPaths: JSON.stringify(updatedPaths) })
      setPaths(updatedPaths)
      toast.success('Download paths saved')
    } catch {
      toast.error('Failed to save download paths')
    } finally {
      setSaving(false)
    }
  }, [])

  const handleAddPath = () => {
    if (!newPath.path || !newPath.name) {
      toast.error('Please fill in all fields')
      return
    }
    const path: DownloadPath = {
      id: Date.now(),
      path: newPath.path,
      name: newPath.name,
      type: newPath.type,
      isActive: true,
    }
    const updated = [...paths, path]
    savePaths(updated)
    setNewPath({ path: '', name: '', type: 'custom' })
    setOpen(false)
  }

  const handleDeletePath = (id: number) => {
    const updated = paths.filter((p) => p.id !== id)
    savePaths(updated)
  }

  const handleToggleActive = (id: number) => {
    const updated = paths.map((p) => p.id === id ? { ...p, isActive: !p.isActive } : p)
    savePaths(updated)
  }

  if (loading) return <div className="p-4 text-muted-foreground">Loading...</div>

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Download Paths</CardTitle>
          <CardDescription>Configure where downloads and media are stored</CardDescription>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" disabled={saving}>
              <Plus className="mr-2 h-4 w-4" />
              Add Path
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Download Path</DialogTitle>
              <DialogDescription>Add a new download destination</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="path-name">Name</Label>
                <Input
                  id="path-name"
                  value={newPath.name}
                  onChange={(e) => setNewPath({ ...newPath, name: e.target.value })}
                  placeholder="e.g., Movies"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="path-type">Type</Label>
                <select
                  id="path-type"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={newPath.type}
                  onChange={(e) => setNewPath({ ...newPath, type: e.target.value })}
                >
                  <option value="custom">Custom</option>
                  <option value="download">Download</option>
                  <option value="scenes">Scenes</option>
                  <option value="incomplete">Incomplete</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="path">Path (container path)</Label>
                <Input
                  id="path"
                  value={newPath.path}
                  onChange={(e) => setNewPath({ ...newPath, path: e.target.value })}
                  placeholder="/downloads/movies"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleAddPath}>Add Path</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {paths.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <FolderOpen className="mx-auto h-12 w-12 mb-4" />
            <p>No download paths configured</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Path</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[80px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paths.map((path) => (
                <TableRow key={path.id}>
                  <TableCell className="font-medium">{path.name}</TableCell>
                  <TableCell className="text-muted-foreground font-mono text-sm">{path.path}</TableCell>
                  <TableCell>
                    <span className="text-xs px-2 py-1 rounded bg-muted">{TYPE_LABELS[path.type] ?? path.type}</span>
                  </TableCell>
                  <TableCell>
                    <button onClick={() => handleToggleActive(path.id)} className="text-xs px-2 py-1 rounded cursor-pointer">
                      {path.isActive ? (
                        <span className="bg-green-500/10 text-green-500">Active</span>
                      ) : (
                        <span className="bg-muted text-muted-foreground">Inactive</span>
                      )}
                    </button>
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" onClick={() => handleDeletePath(path.id)} disabled={saving}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}