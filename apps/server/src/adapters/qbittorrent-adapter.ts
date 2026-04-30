import { BaseAdapter } from './base-adapter'
import type { QBittorrentTorrent } from '@repo/shared-types'
import type { ServiceConnection } from '@repo/shared-types'

export class QBittorrentAdapter extends BaseAdapter {
  readonly type = 'torrent_client'
  readonly provider = 'qbittorrent'

  private sessionCookie: string | null = null
  private authPromise: Promise<void> | null = null

  constructor(connection: ServiceConnection) {
    super(connection)
  }

  protected override getDefaultHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (this.sessionCookie) {
      headers['Cookie'] = this.sessionCookie
    }
    return headers
  }

  async authenticate(): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/v2/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        username: this.connection.username ?? 'admin',
        password: this.connection.password ?? '',
      }),
    })
    const setCookie = response.headers.getSetCookie()
    if (setCookie) {
      this.sessionCookie = setCookie.join('; ')
    }
  }

  protected async ensureAuthenticated(response?: Response): Promise<void> {
    // If we got a 403/401 response, force re-auth
    if (response && (response.status === 403 || response.status === 401)) {
      this.sessionCookie = null
      this.authPromise = null
    }

    if (!this.sessionCookie) {
      if (!this.authPromise) {
        this.authPromise = this.authenticate().finally(() => {
          this.authPromise = null
        })
      }
      await this.authPromise
    }
  }

  private async withAuthRetry<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn()
    } catch (error) {
      // If the error suggests auth failure, retry once
      this.sessionCookie = null
      this.authPromise = null
      await this.ensureAuthenticated()
      return await fn()
    }
  }

  override async healthCheck() {
    return this.performHealthCheck('/api/v2/app/version')
  }

async addTorrent(params: {
    magnetUri?: string
    torrentUrl?: string
    torrentData?: Buffer
    savePath?: string
    category?: string
    tags?: string
  }): Promise<{ success: boolean; message?: string }> {
    await this.ensureAuthenticated()

    const result = await this.doAddTorrent(params)

    // If forbidden, re-auth and retry once
    if (!result.success && (result.message === 'Forbidden' || result.message === 'Unauthorized')) {
      this.sessionCookie = null
      this.authPromise = null
      await this.ensureAuthenticated()
      return this.doAddTorrent(params)
    }

    return result
  }

  private async doAddTorrent(params: {
    magnetUri?: string
    torrentUrl?: string
    torrentData?: Buffer
    savePath?: string
    category?: string
    tags?: string
  }): Promise<{ success: boolean; message?: string }> {
    const formData = new FormData()
    if (params.magnetUri) formData.append('urls', params.magnetUri)
    if (params.torrentUrl) formData.append('urls', params.torrentUrl)
    if (params.torrentData) {
      const blob = new Blob([new Uint8Array(params.torrentData)], { type: 'application/x-bittorrent' })
      formData.append('torrents', blob, 'download.torrent')
    }
    if (params.savePath) formData.append('savepath', params.savePath)
    if (params.category) formData.append('category', params.category)
    if (params.tags) formData.append('tags', params.tags)

    const response = await fetch(`${this.baseUrl}/api/v2/torrents/add`, {
      method: 'POST',
      body: formData,
      headers: {
        'Cookie': this.sessionCookie ?? '',
      },
    })

    const text = await response.text()
    return {
      success: response.ok && text !== 'fails.',
      message: response.ok ? undefined : text,
    }
  }

  async getTorrents(): Promise<QBittorrentTorrent[]> {
    return this.withAuthRetry(async () => {
      await this.ensureAuthenticated()
      const response = await this.fetch('/api/v2/torrents/info')
      if (!response.ok) {
        throw new Error(`Failed to get torrents: HTTP ${response.status}`)
      }
      return await response.json() as QBittorrentTorrent[]
    })
  }

  async pauseTorrent(hash: string): Promise<void> {
    return this.withAuthRetry(async () => {
      await this.ensureAuthenticated()
      await fetch(`${this.baseUrl}/api/v2/torrents/pause`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Cookie': this.sessionCookie ?? '',
        },
        body: `hashes=${hash}`,
      })
    })
  }

  async resumeTorrent(hash: string): Promise<void> {
    return this.withAuthRetry(async () => {
      await this.ensureAuthenticated()
      await fetch(`${this.baseUrl}/api/v2/torrents/resume`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Cookie': this.sessionCookie ?? '',
        },
        body: `hashes=${hash}`,
      })
    })
  }

  async deleteTorrent(hash: string, deleteFiles = false): Promise<void> {
    return this.withAuthRetry(async () => {
      await this.ensureAuthenticated()
      const response = await fetch(`${this.baseUrl}/api/v2/torrents/delete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Cookie': this.sessionCookie ?? '',
        },
        body: `hashes=${hash}&deleteFiles=${deleteFiles}`,
      })
      if (!response.ok) {
        const text = await response.text()
        throw new Error(`Failed to delete torrent: ${response.status} ${text}`)
      }
    })
  }

  async setTorrentLocation(hash: string, location: string): Promise<void> {
    return this.withAuthRetry(async () => {
      await this.ensureAuthenticated()
      await fetch(`${this.baseUrl}/api/v2/torrents/setLocation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Cookie': this.sessionCookie ?? '',
        },
        body: `hashes=${hash}&location=${encodeURIComponent(location)}`,
      })
    })
  }

  async getTorrentFiles(hash: string): Promise<Array<{ name: string; size: number }>> {
    return this.withAuthRetry(async () => {
      await this.ensureAuthenticated()
      const response = await fetch(`${this.baseUrl}/api/v2/torrents/files?hash=${hash}`, {
        headers: { 'Cookie': this.sessionCookie ?? '' },
      })
      if (!response.ok) {
        return []
      }
      return await response.json() as Array<{ name: string; size: number }>
    })
  }
}
