import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import type { CalendarProviderSyncState } from "../models/calendar-sync"
import {
  canTriggerManualSync,
  getCalendarSyncSummary,
  parseCalendarOAuthFeedback,
} from "./calendar-sync-status"

function makeProviderState(
  overrides: Partial<CalendarProviderSyncState> = {}
): CalendarProviderSyncState {
  return {
    provider: "google",
    connected: false,
    providerEmail: null,
    needsReauth: false,
    autoSyncEnabled: false,
    scope: "all_issues",
    syncStatus: "idle",
    lastSyncedAt: null,
    lastSyncedCount: 0,
    lastErrorCode: null,
    syncedEventCount: 0,
    ...overrides,
  }
}

describe("calendar-sync-status domain service", () => {
  it("computes aggregate summary across connected providers", () => {
    const summary = getCalendarSyncSummary([
      makeProviderState({
        provider: "google",
        connected: true,
        autoSyncEnabled: true,
        syncStatus: "synced",
        lastSyncedAt: "2026-12-15T10:00:00Z" as UtcIsoString,
      }),
      makeProviderState({
        provider: "microsoft-entra-id",
        connected: true,
        autoSyncEnabled: false,
        syncStatus: "syncing",
        lastSyncedAt: "2026-12-15T11:30:00Z" as UtcIsoString,
      }),
    ])

    expect(summary.connectedCount).toBe(2)
    expect(summary.autoSyncCount).toBe(1)
    expect(summary.isAnySyncing).toBe(true)
    expect(summary.hasReauthRequired).toBe(false)
    expect(summary.hasError).toBe(false)
    expect(summary.latestSyncedAt).toBe("2026-12-15T11:30:00Z")
  })

  it("flags reauthRequired and blocks manual sync when provider needs reauth or is syncing", () => {
    const reauthProvider = makeProviderState({
      connected: true,
      needsReauth: true,
      syncStatus: "reauth_required",
    })
    const syncingProvider = makeProviderState({
      connected: true,
      syncStatus: "syncing",
    })
    const healthyProvider = makeProviderState({
      connected: true,
      syncStatus: "synced",
    })

    expect(getCalendarSyncSummary([reauthProvider]).hasReauthRequired).toBe(
      true
    )
    expect(canTriggerManualSync(reauthProvider)).toBe(false)
    expect(canTriggerManualSync(syncingProvider)).toBe(false)
    expect(canTriggerManualSync(healthyProvider)).toBe(true)
  })

  it("parses OAuth return query feedback for connected and error outcomes", () => {
    expect(parseCalendarOAuthFeedback({ calendarConnected: "google" })).toEqual(
      {
        kind: "connected",
        provider: "google",
      }
    )

    expect(
      parseCalendarOAuthFeedback({ calendarError: "AccountAlreadyLinked" })
    ).toEqual({
      kind: "error",
      code: "account_already_linked",
    })

    expect(
      parseCalendarOAuthFeedback({ calendarError: "AccessDenied" })
    ).toEqual({
      kind: "error",
      code: "access_denied",
    })

    expect(parseCalendarOAuthFeedback({})).toBeNull()
  })
})
