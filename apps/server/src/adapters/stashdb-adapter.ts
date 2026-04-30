import { BaseAdapter } from './base-adapter'
import type { StashDBScene, StashDBPerformer } from '@repo/shared-types'
import type { ServiceConnection } from '@repo/shared-types'

export class StashDBAdapter extends BaseAdapter {
  readonly type = 'metadata_provider'
  readonly provider = 'stashdb'

  private get graphqlUrl(): string {
    return `${this.baseUrl}/graphql`
  }

  constructor(connection: ServiceConnection) {
    super(connection)
  }

  protected override getDefaultHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'ApiKey': this.connection.apiKey ?? '',
    }
  }

  override async healthCheck() {
    try {
      const result = await this.graphqlRequest('{ systemStatus { databaseSchema } }')
      return { success: !!result, message: result ? 'Connected' : 'No response' }
    } catch (error) {
      return { success: false, message: error instanceof Error ? error.message : 'Connection failed' }
    }
  }

  private async graphqlRequest(query: string, variables?: Record<string, unknown>): Promise<unknown> {
    const response = await fetch(this.graphqlUrl, {
      method: 'POST',
      headers: this.getDefaultHeaders(),
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(30000),
    })
    if (!response.ok) {
      throw new Error(`StashDB GraphQL failed: HTTP ${response.status}`)
    }
    const json = await response.json() as { errors?: Array<{ message: string }>; data?: unknown }
    if (json.errors) {
      throw new Error(`GraphQL errors: ${json.errors.map((e) => e.message).join(', ')}`)
    }
    return json.data
  }

  async searchScenes(query: string, page: number = 1): Promise<StashDBScene[]> {
    const result = await this.graphqlRequest(`
      query SearchScenes($query: String!, $page: Int!) {
        searchScene(search_term: $query, page: $page, per_page: 25) {
          scenes {
            id
            title
            details
            date
            duration
            images { url }
            performers { performer { id name image_path } }
            studio { id name image_path }
          }
          count
        }
      }
    `, { query, page }) as { searchScene?: { scenes: StashDBScene[]; count: number } }

    return result.searchScene?.scenes ?? []
  }

  async searchPerformers(query: string, page: number = 1): Promise<StashDBPerformer[]> {
    const result = await this.graphqlRequest(`
      query SearchPerformers($query: String!, $page: Int!) {
        searchPerformer(search_term: $query, page: $page, per_page: 25) {
          performers {
            id
            name
            disambiguation
            image_path
            birth_date
            country
          }
          count
        }
      }
    `, { query, page }) as { searchPerformer?: { performers: StashDBPerformer[]; count: number } }

    return result.searchPerformer?.performers ?? []
  }

  async getScene(id: string): Promise<StashDBScene | undefined> {
    const result = await this.graphqlRequest(`
      query GetScene($id: ID!) {
        findScene(id: $id) {
          id
          title
          details
          date
          duration
          images { url }
          performers { performer { id name image_path } }
          studio { id name image_path }
        }
      }
    `, { id }) as { findScene?: StashDBScene }

    return result.findScene
  }

  async getPerformerScenes(stashdbId: string): Promise<StashDBScene[]> {
    try {
      const result = await this.graphqlRequest(`
        query GetPerformerScenes($id: ID!) {
          findPerformer(id: $id) {
            id
            name
            scene_count
            scenes(input: {}) {
              id
              title
              details
              date
              duration
              images { url }
              performers { performer { id name image_path } }
              studio { id name image_path }
            }
          }
        }
      `, { id: stashdbId }) as { findPerformer?: { scenes: StashDBScene[] } }

      return result.findPerformer?.scenes ?? []
    } catch (error) {
      return []
    }
  }
}
