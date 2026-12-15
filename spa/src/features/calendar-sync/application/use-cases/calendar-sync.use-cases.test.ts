import { describe, expect, it, vi } from "vitest"
import { ok } from "@/shared/result"
import type { CalendarSyncGatewayPort } from "../../domain/ports/calendar-sync-gateway.port"
import { DisconnectCalendarProviderUseCase } from "./disconnect-calendar-provider.use-case"
import { GetProjectCalendarSyncStateUseCase } from "./get-project-calendar-sync-state.use-case"
import { StartCalendarOAuthConnectUseCase } from "./start-calendar-oauth-connect.use-case"
import { TriggerProjectCalendarSyncUseCase } from "./trigger-project-calendar-sync.use-case"
import { UpdateProjectCalendarSyncUseCase } from "./update-project-calendar-sync.use-case"

function createMockGateway(): CalendarSyncGatewayPort {
  return {
    getProjectSyncState: vi.fn(),
    updateProjectSync: vi.fn(),
    triggerProjectSync: vi.fn(),
    startProviderConnect: vi.fn(),
    disconnectProvider: vi.fn(),
  }
}

describe("calendar-sync application use cases", () => {
  it("delegates project calendar sync state query", async () => {
    const gateway = createMockGateway()
    vi.mocked(gateway.getProjectSyncState).mockResolvedValue(
      ok({ projectId: 12, providers: [] })
    )

    const useCase = new GetProjectCalendarSyncStateUseCase(gateway)
    const result = await useCase.execute(12)

    expect(gateway.getProjectSyncState).toHaveBeenCalledWith(12)
    expect(result).toEqual(ok({ projectId: 12, providers: [] }))
  })

  it("delegates update, trigger, connect, and disconnect commands", async () => {
    const gateway = createMockGateway()
    vi.mocked(gateway.updateProjectSync).mockResolvedValue(
      ok({
        provider: "google",
        connected: true,
        providerEmail: "dev@gmail.com",
        needsReauth: false,
        autoSyncEnabled: true,
        scope: "assigned_to_me",
        syncStatus: "syncing",
        lastSyncedAt: null,
        lastSyncedCount: 0,
        lastErrorCode: null,
        syncedEventCount: 0,
      })
    )
    vi.mocked(gateway.triggerProjectSync).mockResolvedValue(
      ok({
        provider: "google",
        connected: true,
        providerEmail: "dev@gmail.com",
        needsReauth: false,
        autoSyncEnabled: true,
        scope: "assigned_to_me",
        syncStatus: "syncing",
        lastSyncedAt: null,
        lastSyncedCount: 0,
        lastErrorCode: null,
        syncedEventCount: 0,
      })
    )
    vi.mocked(gateway.disconnectProvider).mockResolvedValue(ok())

    await new UpdateProjectCalendarSyncUseCase(gateway).execute({
      projectId: 5,
      provider: "google",
      autoSyncEnabled: true,
      scope: "assigned_to_me",
    })
    await new TriggerProjectCalendarSyncUseCase(gateway).execute({
      projectId: 5,
      provider: "google",
    })
    new StartCalendarOAuthConnectUseCase(gateway).execute({
      provider: "microsoft-entra-id",
      redirectUrl: "/organizations/1/projects/5/summary/gantt",
    })
    await new DisconnectCalendarProviderUseCase(gateway).execute({
      provider: "google",
      removeRemoteEvents: true,
    })

    expect(gateway.updateProjectSync).toHaveBeenCalledWith({
      projectId: 5,
      provider: "google",
      autoSyncEnabled: true,
      scope: "assigned_to_me",
    })
    expect(gateway.triggerProjectSync).toHaveBeenCalledWith({
      projectId: 5,
      provider: "google",
    })
    expect(gateway.startProviderConnect).toHaveBeenCalledWith({
      provider: "microsoft-entra-id",
      redirectUrl: "/organizations/1/projects/5/summary/gantt",
    })
    expect(gateway.disconnectProvider).toHaveBeenCalledWith({
      provider: "google",
      removeRemoteEvents: true,
    })
  })
})
