import type { QBittorrentAdapter } from './qbittorrent-adapter'
import type { ProwlarrAdapter } from './prowlarr-adapter'
import type { TPDBAdapter } from './tpdb-adapter'
import type { StashDBAdapter } from './stashdb-adapter'

export interface AdapterSet {
  qbitAdapter: QBittorrentAdapter | null
  prowlarrAdapter: ProwlarrAdapter | null
  tpdbAdapter: TPDBAdapter | null
  stashdbAdapter: StashDBAdapter | null
}

export class AdapterProvider {
  qbitAdapter: QBittorrentAdapter | null = null
  prowlarrAdapter: ProwlarrAdapter | null = null
  tpdbAdapter: TPDBAdapter | null = null
  stashdbAdapter: StashDBAdapter | null = null

  update(adapters: AdapterSet): void {
    this.qbitAdapter = adapters.qbitAdapter
    this.prowlarrAdapter = adapters.prowlarrAdapter
    this.tpdbAdapter = adapters.tpdbAdapter
    this.stashdbAdapter = adapters.stashdbAdapter
  }
}
