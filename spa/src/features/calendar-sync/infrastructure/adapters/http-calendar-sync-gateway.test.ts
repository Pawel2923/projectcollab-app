import { describe, expect, it, vi } from "vitest"
import { createApiError } from "@/shared/api"
import { HttpCalendarSyncGateway } from "./http-calendar-sync-gateway"

describe("HttpCalendarSyncGateway", () => {
  it("fetches project calendar sync state and maps DTO", async () => {
    const apiClient = {
      get: vi.fn().mockResolvedValue({
        projectId: 7,
        providers: [
          {
            provider: "google",
            connected: true,
            providerEmail: "dev@gmail.com",
            needsReauth: false,
            autoSyncEnabled: true,
            scope: "all_issues",
            syncStatus: "synced",
            lastSyncedAt: "2026-12-15T12:00:00Z",
            lastSyncedCount: 3,
            lastErrorCode: null,
            syncedEventCount: 3,
          },
        ],
      }),
      put: vi.fn(),
      post: vi.fn(),
      delete: vi.fn(),
    }

    const gateway = new HttpCalendarSyncGateway({
      apiClient: apiClient as never,
    })
    const result = await gateway.getProjectSyncState(7)

    expect(apiClient.get).toHaveBeenCalledWith(
      "/core-api/projects/7/calendar-sync"
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.projectId).toBe(7)
      expect(result.value.providers[0]?.provider).toBe("google")
    }
  })

  it("navigates to authenticated calendar OAuth connect URL with redirectUrl", () => {
    const navigateToUrl = vi.fn()
    const gateway = new HttpCalendarSyncGateway({ navigateToUrl })

    gateway.startProviderConnect({
      provider: "google",
      redirectUrl: "/organizations/1/projects/7/summary/gantt",
    })

    expect(navigateToUrl).toHaveBeenCalledWith(
      "/core-api/calendar/oauth/google/connect?redirectUrl=%2Forganizations%2F1%2Fprojects%2F7%2Fsummary%2Fgantt"
    )
  })

  it("returns typed rate_limited error on 429 trigger response", async () => {
    const apiClient = {
      get: vi.fn(),
      put: vi.fn(),
      post: vi
        .fn()
        .mockRejectedValue(createApiError(429, null, "Too many requests")),
      delete: vi.fn(),
    }

    const gateway = new HttpCalendarSyncGateway({
      apiClient: apiClient as never,
    })
    const result = await gateway.triggerProjectSync({
      projectId: 7,
      provider: "google",
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("rate_limited")
    }
  })

  it("sends removeRemoteEvents query flag on disconnect", async () => {
    const apiClient = {
      get: vi.fn(),
      put: vi.fn(),
      post: vi.fn(),
      delete: vi.fn().mockResolvedValue(null),
    }

    const gateway = new HttpCalendarSyncGateway({
      apiClient: apiClient as never,
    })
    const result = await gateway.disconnectProvider({
      provider: "microsoft-entra-id",
      removeRemoteEvents: true,
    })

    expect(apiClient.delete).toHaveBeenCalledWith(
      "/core-api/calendar/connections/microsoft-entra-id?removeRemoteEvents=true"
    )
    expect(result.ok).toBe(true)
  })
})
