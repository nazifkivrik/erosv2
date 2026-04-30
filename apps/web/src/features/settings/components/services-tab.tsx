'use client'
import { useState } from 'react'
import {
  useServiceConnections,
  useCreateServiceConnection,
  useUpdateServiceConnection,
  useDeleteServiceConnection,
  useTestServiceConnection,
} from '@/hooks/use-settings'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import {
  Plus,
  Edit,
  Trash2,
  TestTube,
  CheckCircle,
  XCircle,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import type { ServiceConnection } from '@repo/shared-types'

interface ServiceFormData {
  name: string
  type: string
  provider: string
  url: string
  apiKey: string
  username: string
  password: string
}

function ServiceConnectionForm({
  existing,
  onSuccess,
}: {
  existing?: ServiceConnection
  onSuccess: () => void
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const [formData, setFormData] = useState<ServiceFormData>({
    name: existing?.name ?? '',
    type: existing?.type ?? 'torrent_client',
    provider: existing?.provider ?? '',
    url: existing?.url ?? '',
    apiKey: existing?.apiKey ?? '',
    username: existing?.username ?? '',
    password: '',
  })

  const createConnection = useCreateServiceConnection()
  const updateConnection = useUpdateServiceConnection(existing?.id ?? 0)
  const testConnection = useTestServiceConnection()
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const action = existing
      ? updateConnection.mutateAsync({
          name: formData.name,
          url: formData.url,
          apiKey: formData.apiKey || undefined,
          username: formData.username || undefined,
          password: formData.password || undefined,
        })
      : createConnection.mutateAsync({
          name: formData.name,
          type: formData.type,
          provider: formData.provider,
          url: formData.url,
          apiKey: formData.apiKey || undefined,
          username: formData.username || undefined,
          password: formData.password || undefined,
        })

    action
      .then(() => {
        toast.success(existing ? 'Connection updated' : 'Connection created')
        setOpen(false)
        onSuccess()
      })
      .catch(() => {
        toast.error('Operation failed')
      })
  }

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const result = await testConnection.mutateAsync({
        url: formData.url,
        apiKey: formData.apiKey || undefined,
        username: formData.username || undefined,
        password: formData.password || undefined,
      }) as { success?: boolean; message?: string }
      setTestResult({ success: result.success ?? false, message: result.message ?? 'Test completed' })
    } catch {
      setTestResult({ success: false, message: 'Connection test failed' })
    } finally {
      setTesting(false)
    }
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
            Add Connection
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{existing ? 'Edit Connection' : 'Add Service Connection'}</DialogTitle>
          <DialogDescription>Configure connection to external services</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="type">Type</Label>
              <Select value={formData.type} onValueChange={(v: string) => setFormData({ ...formData, type: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="torrent_client">Torrent Client</SelectItem>
                  <SelectItem value="indexer">Indexer</SelectItem>
                  <SelectItem value="metadata_provider">Metadata Provider</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="provider">Provider</Label>
            <Input
              id="provider"
              value={formData.provider}
              onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
              placeholder="e.g., qBittorrent, Prowlarr, TPDB, StashDB"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="url">URL</Label>
            <Input
              id="url"
              type="url"
              value={formData.url}
              onChange={(e) => setFormData({ ...formData, url: e.target.value })}
              placeholder="http://localhost:8080"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="apiKey">API Key</Label>
              <Input
                id="apiKey"
                value={formData.apiKey}
                onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="Optional"
            />
          </div>

          {testResult && (
            <div
              className={cn(
                'p-3 rounded-lg flex items-center gap-2',
                testResult.success ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'
              )}
            >
              {testResult.success ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {testResult.message}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleTest} disabled={testing}>
              {testing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <TestTube className="mr-2 h-4 w-4" />
              Test Connection
            </Button>
            <Button type="submit" disabled={createConnection.isPending || updateConnection.isPending}>
              {existing ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ServicesTab(): JSX.Element {
  const { data: connections, isLoading } = useServiceConnections()
  const deleteConnection = useDeleteServiceConnection(0)

  const handleDeleteConnection = (id: number) => {
    if (confirm('Are you sure you want to delete this connection?')) {
      deleteConnection.mutate(
        { id } as unknown as undefined,
        {
          onSuccess: () => toast.success('Connection deleted'),
          onError: () => toast.error('Failed to delete connection'),
        }
      )
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Service Connections</CardTitle>
          <CardDescription>Manage external service connections</CardDescription>
        </div>
        <ServiceConnectionForm onSuccess={() => {}} />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : connections?.data && connections.data.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>URL</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {connections.data.map((conn) => (
                <TableRow key={conn.id}>
                  <TableCell className="font-medium">{conn.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{conn.type.replace('_', ' ')}</Badge>
                  </TableCell>
                  <TableCell>{conn.provider}</TableCell>
                  <TableCell className="text-muted-foreground truncate max-w-[200px]">{conn.url}</TableCell>
                  <TableCell>
                    <Badge variant={conn.isActive ? 'default' : 'secondary'}>
                      {conn.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <ServiceConnectionForm existing={conn} onSuccess={() => {}} />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteConnection(conn.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="text-center py-8 text-muted-foreground">No service connections configured</div>
        )}
      </CardContent>
    </Card>
  )
}
