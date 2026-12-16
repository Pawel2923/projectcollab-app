import type { Result } from "@/shared/result"
import type { CalendarSyncError } from "../errors/calendar-sync-error"
import type {
  CalendarProvider,
  CalendarProviderSyncState,
  CalendarSyncScope,
  ProjectCalendarSyncState,
} from "../models/calendar-sync"

export interface UpdateProjectCalendarSyncCommand {
  readonly projectId: number
  readonly provider: CalendarProvider
  readonly autoSyncEnabled: boolean
  readonly scope: CalendarSyncScope
}

export interface TriggerProjectCalendarSyncCommand {
  readonly projectId: number
  readonly provider: CalendarProvider
}

export interface StartCalendarOAuthConnectCommand {
  readonly provider: CalendarProvider
  readonly redirectUrl?: string
}

export interface DisconnectCalendarProviderCommand {
  readonly provider: CalendarProvider
  readonly removeRemoteEvents: boolean
}

export interface CalendarSyncGatewayPort {
  getProjectSyncState(
    projectId: number
  ): Promise<Result<ProjectCalendarSyncState, CalendarSyncError>>
  updateProjectSync(
    command: UpdateProjectCalendarSyncCommand
  ): Promise<Result<CalendarProviderSyncState, CalendarSyncError>>
  triggerProjectSync(
    command: TriggerProjectCalendarSyncCommand
  ): Promise<Result<CalendarProviderSyncState, CalendarSyncError>>
  startProviderConnect(command: StartCalendarOAuthConnectCommand): void
  disconnectProvider(
    command: DisconnectCalendarProviderCommand
  ): Promise<Result<void, CalendarSyncError>>
}
