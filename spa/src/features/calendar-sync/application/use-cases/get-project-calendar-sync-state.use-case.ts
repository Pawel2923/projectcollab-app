import type { Result } from "@/shared/result"
import type { CalendarSyncError } from "../../domain/errors/calendar-sync-error"
import type { ProjectCalendarSyncState } from "../../domain/models/calendar-sync"
import type { CalendarSyncGatewayPort } from "../../domain/ports/calendar-sync-gateway.port"
import { calendarSyncGateway as defaultGateway } from "../../infrastructure/adapters/http-calendar-sync-gateway"

export class GetProjectCalendarSyncStateUseCase {
  private readonly gateway: CalendarSyncGatewayPort

  constructor(gateway: CalendarSyncGatewayPort = defaultGateway) {
    this.gateway = gateway
  }

  public execute(
    projectId: number
  ): Promise<Result<ProjectCalendarSyncState, CalendarSyncError>> {
    return this.gateway.getProjectSyncState(projectId)
  }
}

export const getProjectCalendarSyncStateUseCase =
  new GetProjectCalendarSyncStateUseCase()
