import { isApiError } from "@/shared/api"
import type { UtcIsoString } from "@/shared/datetime"
import {
  createCalendarSyncError,
  type CalendarSyncError,
} from "../../domain/errors/calendar-sync-error"
import {
  isCalendarProvider,
  isCalendarSyncScope,
  isCalendarSyncStatus,
  type CalendarProviderSyncState,
  type ProjectCalendarSyncState,
} from "../../domain/models/calendar-sync"
import type {
  ApiCalendarProviderSyncStatusDto,
  ApiProjectCalendarSyncStateDto,
} from "../dto/calendar-sync-api.dto"

export const CalendarSyncMapper = {
  toProviderSyncState(
    dto: ApiCalendarProviderSyncStatusDto
  ): CalendarProviderSyncState | null {
    if (!isCalendarProvider(dto.provider)) {
      return null
    }

    return {
      provider: dto.provider,
      connected: Boolean(dto.connected),
      providerEmail:
        typeof dto.providerEmail === "string" && dto.providerEmail.trim() !== ""
          ? dto.providerEmail
          : null,
      needsReauth: Boolean(dto.needsReauth),
      autoSyncEnabled: Boolean(dto.autoSyncEnabled),
      scope: isCalendarSyncScope(dto.scope) ? dto.scope : "all_issues",
      syncStatus: isCalendarSyncStatus(dto.syncStatus)
        ? dto.syncStatus
        : "idle",
      lastSyncedAt:
        typeof dto.lastSyncedAt === "string" && dto.lastSyncedAt.trim() !== ""
          ? (dto.lastSyncedAt as UtcIsoString)
          : null,
      lastSyncedCount:
        typeof dto.lastSyncedCount === "number" && dto.lastSyncedCount >= 0
          ? dto.lastSyncedCount
          : 0,
      lastErrorCode:
        typeof dto.lastErrorCode === "string" && dto.lastErrorCode.trim() !== ""
          ? dto.lastErrorCode
          : null,
      syncedEventCount:
        typeof dto.syncedEventCount === "number" && dto.syncedEventCount >= 0
          ? dto.syncedEventCount
          : 0,
    }
  },

  toProjectSyncState(
    dto: ApiProjectCalendarSyncStateDto
  ): ProjectCalendarSyncState {
    const providers: CalendarProviderSyncState[] = []
    for (const item of dto.providers ?? []) {
      const mapped = CalendarSyncMapper.toProviderSyncState(item)
      if (mapped !== null) {
        providers.push(mapped)
      }
    }

    return {
      projectId: typeof dto.projectId === "number" ? dto.projectId : 0,
      providers,
    }
  },

  toError(error: unknown): CalendarSyncError {
    if (isApiError(error)) {
      const detail = error.message || "Calendar sync request failed."
      if (error.status === 403) {
        return createCalendarSyncError("forbidden", detail)
      }
      if (error.status === 404) {
        return createCalendarSyncError("not_found", detail)
      }
      if (error.status === 429) {
        return createCalendarSyncError("rate_limited", detail)
      }
      if (error.status === 409) {
        if (/re-?auth/i.test(detail)) {
          return createCalendarSyncError("reauth_required", detail)
        }
        return createCalendarSyncError("provider_not_connected", detail)
      }
      if (error.status === 400 || error.status === 422) {
        return createCalendarSyncError("validation", detail)
      }
      return createCalendarSyncError("unknown", detail)
    }

    if (error instanceof TypeError) {
      return createCalendarSyncError("network", error.message)
    }

    return createCalendarSyncError(
      "unknown",
      error instanceof Error ? error.message : "Unexpected calendar sync error."
    )
  },
}
