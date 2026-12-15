import type {
  CalendarSyncGatewayPort,
  StartCalendarOAuthConnectCommand,
} from "../../domain/ports/calendar-sync-gateway.port"
import { calendarSyncGateway as defaultGateway } from "../../infrastructure/adapters/http-calendar-sync-gateway"

export class StartCalendarOAuthConnectUseCase {
  private readonly gateway: CalendarSyncGatewayPort

  constructor(gateway: CalendarSyncGatewayPort = defaultGateway) {
    this.gateway = gateway
  }

  public execute(command: StartCalendarOAuthConnectCommand): void {
    this.gateway.startProviderConnect(command)
  }
}

export const startCalendarOAuthConnectUseCase =
  new StartCalendarOAuthConnectUseCase()
