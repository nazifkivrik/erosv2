import { BaseAdapter } from './base-adapter'
import type { FlareSolverrResponse } from '@repo/shared-types'
import type { ServiceConnection } from '@repo/shared-types'

export class FlareSolverrAdapter extends BaseAdapter {
  readonly type = 'utility'
  readonly provider = 'flaresolverr'

  constructor(connection: ServiceConnection) {
    super(connection)
  }

  async healthCheck() {
    return this.performHealthCheck('/health')
  }

  async solveCloudflare(url: string): Promise<{ html: string; cookies: number } | undefined> {
    const response = await this.fetch('/v1', {
      method: 'POST',
      body: JSON.stringify({
        cmd: 'request.get',
        url,
        maxTimeout: 60000,
      }),
    })

    if (!response.ok) {
      return undefined
    }

    const data = await response.json() as FlareSolverrResponse
    if (data.status !== 'ok' || !data.solution) {
      return undefined
    }

    return {
      html: data.solution.response ?? '',
      cookies: data.solution.cookies ?? 0,
    }
  }
}
