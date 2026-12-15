import type { Result } from "@/shared/result"
import type { CalendarSyncError } from "../../domain/errors/calendar-sync-error"
import type {
  CalendarSyncGatewayPort,
  DisconnectCalendarProviderCommand,
} from "../../domain/ports/calendar-sync-gateway.port"
import { calendarSyncGateway as defaultGateway } from "../../infrastructure/adapters/http-calendar-sync-gateway"

export class DisconnectCalendarProviderUseCase {
  private readonly gateway: CalendarSyncGatewayPort

  constructor(gateway: CalendarSyncGatewayPort = defaultGateway) {
    this.gateway = gateway
  }

  public execute(
    command: DisconnectCalendarProviderCommand
  ): Promise<Result<void, CalendarSyncError>> {
    return this.gateway.disconnectProvider(command)
  }
}

export const disconnectCalendarProviderUseCase =
  new DisconnectCalendarProviderUseCase()
