import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SearchView } from '@/features/search/components/search-view'
import { DiscoveryView } from '@/features/discovery/components/discovery-view'
import { Search, HardDrive } from 'lucide-react'

export default function SearchPage(): JSX.Element {
  return (
    <Tabs defaultValue="metadata" className="space-y-6">
      <TabsList>
        <TabsTrigger value="metadata" className="flex items-center gap-2">
          <Search className="h-4 w-4" />
          Metadata
        </TabsTrigger>
        <TabsTrigger value="torrents" className="flex items-center gap-2">
          <HardDrive className="h-4 w-4" />
          Torrents
        </TabsTrigger>
      </TabsList>
      <TabsContent value="metadata">
        <SearchView />
      </TabsContent>
      <TabsContent value="torrents">
        <DiscoveryView />
      </TabsContent>
    </Tabs>
  )
}