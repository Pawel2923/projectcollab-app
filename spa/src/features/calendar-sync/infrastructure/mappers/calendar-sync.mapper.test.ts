import { describe, expect, it } from "vitest"
import { createApiError } from "@/shared/api"
import { CalendarSyncMapper } from "./calendar-sync.mapper"

describe("CalendarSyncMapper", () => {
  it("maps API Platform ProjectCalendarSyncState DTO to domain model", () => {
    const domain = CalendarSyncMapper.toProjectSyncState({
      projectId: 9,
      providers: [
        {
          provider: "google",
          connected: true,
          providerEmail: "alice@gmail.com",
          needsReauth: false,
          autoSyncEnabled: true,
          scope: "assigned_to_me",
          syncStatus: "synced",
          lastSyncedAt: "2026-12-15T12:00:00Z",
          lastSyncedCount: 4,
          lastErrorCode: null,
          syncedEventCount: 4,
        },
        {
          provider: "unknown-provider",
          connected: false,
        },
      ],
    })

    expect(domain.projectId).toBe(9)
    expect(domain.providers).toHaveLength(1)
    expect(domain.providers[0]).toEqual({
      provider: "google",
      connected: true,
      providerEmail: "alice@gmail.com",
      needsReauth: false,
      autoSyncEnabled: true,
      scope: "assigned_to_me",
      syncStatus: "synced",
      lastSyncedAt: "2026-12-15T12:00:00Z",
      lastSyncedCount: 4,
      lastErrorCode: null,
      syncedEventCount: 4,
    })
  })

  it("maps HTTP errors to CalendarSyncError discriminated kinds", () => {
    expect(
      CalendarSyncMapper.toError(createApiError(429, null, "Too many")).kind
    ).toBe("rate_limited")
    expect(
      CalendarSyncMapper.toError(
        createApiError(409, {
          detail: "Calendar provider requires re-authentication.",
        })
      ).kind
    ).toBe("reauth_required")
    expect(
      CalendarSyncMapper.toError(
        createApiError(409, { detail: "Calendar provider is not connected." })
      ).kind
    ).toBe("provider_not_connected")
    expect(
      CalendarSyncMapper.toError(createApiError(403, null, "Forbidden")).kind
    ).toBe("forbidden")
  })
})
