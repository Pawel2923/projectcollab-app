import { m } from "@/paraglide/messages"
import type { CalendarProvider } from "../../domain/models/calendar-sync"

export function getCalendarProviderName(provider: CalendarProvider): string {
  switch (provider) {
    case "google":
      return m.calendar_sync_provider_google()
    case "microsoft-entra-id":
      return m.calendar_sync_provider_microsoft()
  }
}
