'use client'
import { useState } from 'react'
import {
  Settings as SettingsIcon,
  Server,
  HardDrive,
  Download,
  Brain,
  Clock,
  FolderSync,
  Star,
  Zap,
} from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GeneralTab } from './general-tab'
import { ServicesTab } from './services-tab'
import { QualityProfilesTab } from './quality-profiles-tab'
import { DownloadPathsTab } from './download-paths-tab'
import { TorrentManagementTab } from './torrent-management-tab'
import { MatchingTab } from './matching-tab'
import { JobSchedulesTab } from './job-schedules-tab'
import { FileManagementTab } from './file-management-tab'

export function SettingsView(): JSX.Element {
  const [activeTab, setActiveTab] = useState('general')

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Configure your Eros application</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="general">
            <SettingsIcon className="mr-2 h-4 w-4" />
            General
          </TabsTrigger>
          <TabsTrigger value="services">
            <Server className="mr-2 h-4 w-4" />
            Services
          </TabsTrigger>
          <TabsTrigger value="quality-profiles">
            <Star className="mr-2 h-4 w-4" />
            Quality
          </TabsTrigger>
          <TabsTrigger value="download-paths">
            <HardDrive className="mr-2 h-4 w-4" />
            Download Paths
          </TabsTrigger>
          <TabsTrigger value="torrent-management">
            <Download className="mr-2 h-4 w-4" />
            Torrent
          </TabsTrigger>
          <TabsTrigger value="matching">
            <Zap className="mr-2 h-4 w-4" />
            Matching
          </TabsTrigger>
          <TabsTrigger value="job-schedules">
            <Clock className="mr-2 h-4 w-4" />
            Jobs
          </TabsTrigger>
          <TabsTrigger value="file-management">
            <FolderSync className="mr-2 h-4 w-4" />
            File Mgmt
          </TabsTrigger>
        </TabsList>

        {activeTab === 'general' && (
          <TabsContent value="general" className="mt-4">
            <GeneralTab />
          </TabsContent>
        )}
        {activeTab === 'services' && (
          <TabsContent value="services" className="mt-4">
            <ServicesTab />
          </TabsContent>
        )}
        {activeTab === 'quality-profiles' && (
          <TabsContent value="quality-profiles" className="mt-4">
            <QualityProfilesTab />
          </TabsContent>
        )}
        {activeTab === 'download-paths' && (
          <TabsContent value="download-paths" className="mt-4">
            <DownloadPathsTab />
          </TabsContent>
        )}
        {activeTab === 'torrent-management' && (
          <TabsContent value="torrent-management" className="mt-4">
            <TorrentManagementTab />
          </TabsContent>
        )}
        {activeTab === 'matching' && (
          <TabsContent value="matching" className="mt-4">
            <MatchingTab />
          </TabsContent>
        )}
        {activeTab === 'job-schedules' && (
          <TabsContent value="job-schedules" className="mt-4">
            <JobSchedulesTab />
          </TabsContent>
        )}
        {activeTab === 'file-management' && (
          <TabsContent value="file-management" className="mt-4">
            <FileManagementTab />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
