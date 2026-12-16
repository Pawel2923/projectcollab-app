import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import { calendarSyncKeys } from "../../application/calendar-sync-keys"
import { CalendarOAuthFeedbackBanner } from "./CalendarOAuthFeedbackBanner"
import { ProjectCalendarSyncControl } from "./ProjectCalendarSyncControl"

vi.mock("@/features/authentication", () => ({
  useUserContext: () => ({
    user: { id: 1, email: "dev@example.com", roles: ["ROLE_USER"] },
  }),
}))

function createSeededQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
    },
  })
}

describe("ProjectCalendarSyncControl", () => {
  it("renders calendar sync trigger with active auto-sync badge", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(calendarSyncKeys.project(11), {
      projectId: 11,
      providers: [
        {
          provider: "google",
          connected: true,
          providerEmail: "alice@gmail.com",
          needsReauth: false,
          autoSyncEnabled: true,
          scope: "all_issues",
          syncStatus: "synced",
          lastSyncedAt: "2026-12-15T10:00:00Z" as UtcIsoString,
          lastSyncedCount: 5,
          lastErrorCode: null,
          syncedEventCount: 5,
        },
      ],
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ProjectCalendarSyncControl organizationId={5} projectId={11} />
      </QueryClientProvider>
    )

    expect(html).toContain('data-slot="calendar-sync-trigger"')
    expect(html).toContain(m.calendar_sync_button_label())
  })

  it("renders syncing label while any provider is syncing", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(calendarSyncKeys.project(11), {
      projectId: 11,
      providers: [
        {
          provider: "google",
          connected: true,
          providerEmail: "alice@gmail.com",
          needsReauth: false,
          autoSyncEnabled: true,
          scope: "all_issues",
          syncStatus: "syncing",
          lastSyncedAt: null,
          lastSyncedCount: 0,
          lastErrorCode: null,
          syncedEventCount: 0,
        },
      ],
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ProjectCalendarSyncControl organizationId={5} projectId={11} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.calendar_sync_button_syncing())
  })
})

describe("CalendarOAuthFeedbackBanner", () => {
  it("renders connected success message and error messages", () => {
    const connectedHtml = renderToString(
      <CalendarOAuthFeedbackBanner
        feedback={{ kind: "connected", provider: "google" }}
        onDismiss={vi.fn()}
      />
    )
    expect(connectedHtml).toContain(
      m.calendar_sync_oauth_connected({
        provider: m.calendar_sync_provider_google(),
      })
    )

    const errorHtml = renderToString(
      <CalendarOAuthFeedbackBanner
        feedback={{ kind: "error", code: "account_already_linked" }}
        onDismiss={vi.fn()}
      />
    )
    expect(errorHtml).toContain(m.calendar_sync_oauth_error_already_linked())
  })
})
