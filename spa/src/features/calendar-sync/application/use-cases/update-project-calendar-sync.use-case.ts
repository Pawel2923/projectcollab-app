import type { Result } from "@/shared/result"
import type { CalendarSyncError } from "../../domain/errors/calendar-sync-error"
import type { CalendarProviderSyncState } from "../../domain/models/calendar-sync"
import type {
  CalendarSyncGatewayPort,
  UpdateProjectCalendarSyncCommand,
} from "../../domain/ports/calendar-sync-gateway.port"
import { calendarSyncGateway as defaultGateway } from "../../infrastructure/adapters/http-calendar-sync-gateway"

export class UpdateProjectCalendarSyncUseCase {
  private readonly gateway: CalendarSyncGatewayPort

  constructor(gateway: CalendarSyncGatewayPort = defaultGateway) {
    this.gateway = gateway
  }

  public execute(
    command: UpdateProjectCalendarSyncCommand
  ): Promise<Result<CalendarProviderSyncState, CalendarSyncError>> {
    return this.gateway.updateProjectSync(command)
  }
}

export const updateProjectCalendarSyncUseCase =
  new UpdateProjectCalendarSyncUseCase()
