// Schema exports
export { users, type User, type NewUser, UserRole, type UserRoleValue } from './users'
export { sessions, type Session, type NewSession } from './sessions'
export { performers, type Performer, type NewPerformer } from './performers'
export { studios, type Studio, type NewStudio } from './studios'
export { scenes, type Scene, type NewScene, SceneStatus, type SceneStatusValue } from './scenes'
export { sceneFiles, type SceneFile, type NewSceneFile } from './scene-files'
export { scenePerformers, type ScenePerformer, type NewScenePerformer } from './scene-performers'
export { sceneStudios, type SceneStudio, type NewSceneStudio } from './scene-studios'
export {
  torrentGroups,
  torrentGroupMembers,
  type TorrentGroup,
  type NewTorrentGroup,
  type TorrentGroupMember,
  type NewTorrentGroupMember,
  TorrentGroupStatus,
  type TorrentGroupStatusValue,
} from './torrent-groups'
export {
  qualityProfiles,
  type QualityProfile,
  type NewQualityProfile,
  type QualityPreference,
  Quality,
  type QualityValue,
  Source,
  type SourceValue,
} from './quality-profiles'
export {
  subscriptions,
  type Subscription,
  type NewSubscription,
  SubscriptionType,
  type SubscriptionTypeValue,
  SubscriptionStatus,
  type SubscriptionStatusValue,
} from './subscriptions'
export {
  downloadQueue,
  type DownloadQueueItem,
  type NewDownloadQueueItem,
  DownloadStatus,
  type DownloadStatusValue,
} from './download-queue'
export {
  settings,
  type Setting,
  type NewSetting,
  SettingCategory,
  type SettingCategoryValue,
} from './settings'
export {
  serviceConnections,
  type ServiceConnection,
  type NewServiceConnection,
  ServiceType,
  type ServiceTypeValue,
} from './service-connections'
export {
  jobLogs,
  type JobLog,
  type NewJobLog,
  JobLogStatus,
  type JobLogStatusValue,
  JobType,
  type JobTypeValue,
} from './job-logs'
export {
  torrentBlacklist,
  type TorrentBlacklistItem,
  type NewTorrentBlacklistItem,
} from './torrent-blacklist'

// Schema object for Drizzle
import { users } from './users'
import { sessions } from './sessions'
import { performers } from './performers'
import { studios } from './studios'
import { scenes } from './scenes'
import { sceneFiles } from './scene-files'
import { scenePerformers } from './scene-performers'
import { sceneStudios } from './scene-studios'
import { torrentGroups, torrentGroupMembers } from './torrent-groups'
import { qualityProfiles } from './quality-profiles'
import { subscriptions } from './subscriptions'
import { downloadQueue } from './download-queue'
import { settings } from './settings'
import { serviceConnections } from './service-connections'
import { jobLogs } from './job-logs'
import { torrentBlacklist } from './torrent-blacklist'

export const schema = {
  users,
  sessions,
  performers,
  studios,
  scenes,
  sceneFiles,
  scenePerformers,
  sceneStudios,
  torrentGroups,
  torrentGroupMembers,
  qualityProfiles,
  subscriptions,
  downloadQueue,
  settings,
  serviceConnections,
  jobLogs,
  torrentBlacklist,
}
