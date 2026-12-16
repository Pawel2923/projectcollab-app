import { apiClient as defaultApiClient, formatApiUrl } from "@/shared/api"
import { err, ok, type Result } from "@/shared/result"
import type { CalendarSyncError } from "../../domain/errors/calendar-sync-error"
import type {
  CalendarProviderSyncState,
  ProjectCalendarSyncState,
} from "../../domain/models/calendar-sync"
import type {
  CalendarSyncGatewayPort,
  DisconnectCalendarProviderCommand,
  StartCalendarOAuthConnectCommand,
  TriggerProjectCalendarSyncCommand,
  UpdateProjectCalendarSyncCommand,
} from "../../domain/ports/calendar-sync-gateway.port"
import type {
  ApiCalendarProviderSyncStatusDto,
  ApiProjectCalendarSyncStateDto,
} from "../dto/calendar-sync-api.dto"
import { CalendarSyncMapper } from "../mappers/calendar-sync.mapper"

interface HttpCalendarSyncGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
  readonly navigateToUrl?: (url: string) => void
}

function defaultNavigateToUrl(url: string): void {
  if (typeof window !== "undefined") {
    window.location.assign(url)
  }
}

export class HttpCalendarSyncGateway implements CalendarSyncGatewayPort {
  private readonly client: typeof defaultApiClient
  private readonly navigateToUrl: (url: string) => void

  constructor(dependencies: HttpCalendarSyncGatewayDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
    this.navigateToUrl = dependencies.navigateToUrl ?? defaultNavigateToUrl
  }

  public async getProjectSyncState(
    projectId: number
  ): Promise<Result<ProjectCalendarSyncState, CalendarSyncError>> {
    try {
      const dto = await this.client.get<ApiProjectCalendarSyncStateDto>(
        `/core-api/projects/${projectId}/calendar-sync`
      )
      return ok(CalendarSyncMapper.toProjectSyncState(dto))
    } catch (error: unknown) {
      return err(CalendarSyncMapper.toError(error))
    }
  }

  public async updateProjectSync(
    command: UpdateProjectCalendarSyncCommand
  ): Promise<Result<CalendarProviderSyncState, CalendarSyncError>> {
    try {
      const dto = await this.client.put<ApiCalendarProviderSyncStatusDto>(
        `/core-api/projects/${command.projectId}/calendar-sync/${encodeURIComponent(command.provider)}`,
        {
          autoSyncEnabled: command.autoSyncEnabled,
          scope: command.scope,
        },
        {
          headers: {
            "Content-Type": "application/ld+json",
          },
        }
      )
      const mapped = CalendarSyncMapper.toProviderSyncState(dto)
      if (mapped === null) {
        return err(
          CalendarSyncMapper.toError(new Error("Invalid sync state response"))
        )
      }
      return ok(mapped)
    } catch (error: unknown) {
      return err(CalendarSyncMapper.toError(error))
    }
  }

  public async triggerProjectSync(
    command: TriggerProjectCalendarSyncCommand
  ): Promise<Result<CalendarProviderSyncState, CalendarSyncError>> {
    try {
      const dto = await this.client.post<ApiCalendarProviderSyncStatusDto>(
        `/core-api/projects/${command.projectId}/calendar-sync/${encodeURIComponent(command.provider)}/sync`,
        {},
        {
          headers: {
            "Content-Type": "application/ld+json",
          },
        }
      )
      const mapped = CalendarSyncMapper.toProviderSyncState(dto)
      if (mapped === null) {
        return err(
          CalendarSyncMapper.toError(new Error("Invalid sync trigger response"))
        )
      }
      return ok(mapped)
    } catch (error: unknown) {
      return err(CalendarSyncMapper.toError(error))
    }
  }

  public startProviderConnect(command: StartCalendarOAuthConnectCommand): void {
    const query = new URLSearchParams()
    if (command.redirectUrl) {
      query.set("redirectUrl", command.redirectUrl)
    }
    const basePath = formatApiUrl(
      `/calendar/oauth/${encodeURIComponent(command.provider)}/connect`
    )
    const queryString = query.toString()
    const targetUrl = queryString ? `${basePath}?${queryString}` : basePath
    this.navigateToUrl(targetUrl)
  }

  public async disconnectProvider(
    command: DisconnectCalendarProviderCommand
  ): Promise<Result<void, CalendarSyncError>> {
    try {
      const query = command.removeRemoteEvents
        ? "?removeRemoteEvents=true"
        : "?removeRemoteEvents=false"
      await this.client.delete(
        `/core-api/calendar/connections/${encodeURIComponent(command.provider)}${query}`
      )
      return ok()
    } catch (error: unknown) {
      return err(CalendarSyncMapper.toError(error))
    }
  }
}

export const calendarSyncGateway = new HttpCalendarSyncGateway()
