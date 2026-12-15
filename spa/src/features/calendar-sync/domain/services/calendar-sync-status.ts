import type { UtcIsoString } from "@/shared/datetime"
import {
  isCalendarProvider,
  type CalendarOAuthFeedback,
  type CalendarProviderSyncState,
  type CalendarSyncSummary,
} from "../models/calendar-sync"

export function getCalendarSyncSummary(
  providers: readonly CalendarProviderSyncState[]
): CalendarSyncSummary {
  let connectedCount = 0
  let autoSyncCount = 0
  let isAnySyncing = false
  let hasReauthRequired = false
  let hasError = false
  let latestSyncedAt: UtcIsoString | null = null
  let latestSyncedMs = -Infinity

  for (const provider of providers) {
    if (provider.connected) {
      connectedCount += 1
    }
    if (provider.connected && provider.autoSyncEnabled) {
      autoSyncCount += 1
    }
    if (provider.syncStatus === "syncing") {
      isAnySyncing = true
    }
    if (provider.needsReauth || provider.syncStatus === "reauth_required") {
      hasReauthRequired = true
    }
    if (provider.syncStatus === "error") {
      hasError = true
    }
    if (provider.lastSyncedAt) {
      const parsed = Date.parse(provider.lastSyncedAt)
      if (!Number.isNaN(parsed) && parsed > latestSyncedMs) {
        latestSyncedMs = parsed
        latestSyncedAt = provider.lastSyncedAt
      }
    }
  }

  return {
    connectedCount,
    autoSyncCount,
    isAnySyncing,
    hasReauthRequired,
    hasError,
    latestSyncedAt,
  }
}

export function canTriggerManualSync(
  provider: CalendarProviderSyncState
): boolean {
  return (
    provider.connected &&
    !provider.needsReauth &&
    provider.syncStatus !== "syncing" &&
    provider.syncStatus !== "reauth_required"
  )
}

export function parseCalendarOAuthFeedback(params: {
  readonly calendarConnected?: unknown
  readonly calendarError?: unknown
}): CalendarOAuthFeedback | null {
  if (isCalendarProvider(params.calendarConnected)) {
    return { kind: "connected", provider: params.calendarConnected }
  }

  if (
    typeof params.calendarError === "string" &&
    params.calendarError.trim() !== ""
  ) {
    const normalized = params.calendarError.trim()
    switch (normalized) {
      case "AccountAlreadyLinked":
        return { kind: "error", code: "account_already_linked" }
      case "AccessDenied":
        return { kind: "error", code: "access_denied" }
      case "Configuration":
        return { kind: "error", code: "configuration" }
      default:
        return { kind: "error", code: "callback_failed" }
    }
  }

  return null
}
