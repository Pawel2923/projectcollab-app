import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    children,
    ...props
  }: {
    to: string
    params?: Record<string, string>
    children?: React.ReactNode
    [key: string]: unknown
  }) => {
    const href = to.replace(
      /\$(\w+)/g,
      (_, key: string) => params?.[key] ?? `$${key}`
    )
    return (
      <a href={href} {...props}>
        {children}
      </a>
    )
  },
}))

vi.mock("@/features/authentication", () => ({
  useUserContext: () => ({
    user: { id: 1, email: "dev@example.com", roles: ["ROLE_USER"] },
  }),
}))

import { calendarSyncKeys } from "@/features/calendar-sync"
import type { UtcIsoString } from "@/shared/datetime"
import { projectKeys } from "../../application/project-keys"
import { ProjectGanttView } from "./ProjectGanttView"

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

const SAMPLE_SNAPSHOT = {
  statuses: [
    { id: 1, iri: "/core-api/issue_statuses/1", value: "In progress" },
  ],
  sprints: [
    {
      id: 10,
      iri: "/core-api/sprints/10",
      name: "Sprint Alpha",
      isArchived: false,
      startDate: "2026-12-01T00:00:00Z" as UtcIsoString,
      endDate: "2026-12-14T00:00:00Z" as UtcIsoString,
    },
    {
      id: 20,
      iri: "/core-api/sprints/20",
      name: "Sprint Beta",
      isArchived: false,
      startDate: null,
      endDate: null,
    },
  ],
  issues: [
    {
      id: 101,
      key: "WEB-1",
      title: "Build Gantt timeline",
      statusIri: "/core-api/issue_statuses/1",
      priority: "high" as const,
      estimatedMinutes: 120,
      loggedMinutes: 60,
      startDate: "2026-12-08T00:00:00Z" as UtcIsoString,
      endDate: "2026-12-12T00:00:00Z" as UtcIsoString,
      sprintIds: [10],
    },
    {
      id: 102,
      key: "WEB-2",
      title: "Unassigned backlog item",
      statusIri: "/core-api/issue_statuses/1",
      priority: "medium" as const,
      estimatedMinutes: 60,
      loggedMinutes: 0,
      startDate: "2026-12-09T00:00:00Z" as UtcIsoString,
      endDate: "2026-12-11T00:00:00Z" as UtcIsoString,
      sprintIds: [],
    },
  ],
}

describe("ProjectGanttView", () => {
  it("renders sprint groups, unassigned tasks, range buttons, timeline bars, and issue links", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(projectKeys.overview(11), SAMPLE_SNAPSHOT)
    queryClient.setQueryData(calendarSyncKeys.project(11), {
      projectId: 11,
      providers: [],
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ProjectGanttView
          organizationId={5}
          projectId={11}
          sprintFilter={{ kind: "all" }}
          viewRange="week"
          anchorDate={null}
          onSprintFilterChange={vi.fn()}
          onViewRangeChange={vi.fn()}
          onNavigateRange={vi.fn()}
          onResetToToday={vi.fn()}
          nowMs={Date.parse("2026-12-10T00:00:00Z")}
        />
      </QueryClientProvider>
    )

    expect(html).toContain("Sprint Alpha")
    expect(html).toContain("Sprint Beta")
    expect(html).toContain(m.project_gantt_sprint_unassigned())
    expect(html).toContain("WEB-1: Build Gantt timeline")
    expect(html).toContain("WEB-2: Unassigned backlog item")
    expect(html).toContain('href="/organizations/5/projects/11/issues/101"')
    expect(html).toContain('data-slot="gantt-task-bar"')
    expect(html).toContain('data-slot="gantt-today-marker"')
    expect(html).toContain('data-slot="gantt-period-label"')
    expect(html).toContain(`aria-label="${m.project_gantt_nav_prev()}"`)
    expect(html).toContain(`aria-label="${m.project_gantt_nav_next()}"`)
    expect(html).toContain(m.project_gantt_nav_today())
    expect(html).toContain(m.project_gantt_range_day())
    expect(html).toContain(m.project_gantt_range_week())
    expect(html).toContain(m.project_gantt_range_month())
    expect(html).toContain(m.project_gantt_week_label({ number: "1" }))
    expect(html).toContain('data-slot="calendar-sync-trigger"')
  })

  it("hides the today marker when navigated to a period outside today", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(projectKeys.overview(11), SAMPLE_SNAPSHOT)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ProjectGanttView
          organizationId={5}
          projectId={11}
          sprintFilter={{ kind: "all" }}
          viewRange="day"
          anchorDate="2027-02-15"
          onSprintFilterChange={vi.fn()}
          onViewRangeChange={vi.fn()}
          onNavigateRange={vi.fn()}
          onResetToToday={vi.fn()}
          nowMs={Date.parse("2026-12-10T00:00:00Z")}
        />
      </QueryClientProvider>
    )

    expect(html).not.toContain('data-slot="gantt-today-marker"')
    expect(html).toContain('data-slot="gantt-period-label"')
  })

  it("filters rendered rows to the selected sprint", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(projectKeys.overview(11), SAMPLE_SNAPSHOT)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ProjectGanttView
          organizationId={5}
          projectId={11}
          sprintFilter={{ kind: "sprint", sprintId: 10 }}
          viewRange="day"
          anchorDate={null}
          onSprintFilterChange={vi.fn()}
          onViewRangeChange={vi.fn()}
          onNavigateRange={vi.fn()}
          onResetToToday={vi.fn()}
          nowMs={Date.parse("2026-12-10T00:00:00Z")}
        />
      </QueryClientProvider>
    )

    expect(html).toContain("Sprint Alpha")
    expect(html).toContain("WEB-1: Build Gantt timeline")
    expect(html).not.toContain("Sprint Beta")
    expect(html).not.toContain("WEB-2: Unassigned backlog item")
  })

  it("renders empty state when filter matches no sprints or issues", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(projectKeys.overview(11), {
      statuses: [],
      sprints: [],
      issues: [],
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ProjectGanttView
          organizationId={5}
          projectId={11}
          sprintFilter={{ kind: "all" }}
          viewRange="month"
          anchorDate={null}
          onSprintFilterChange={vi.fn()}
          onViewRangeChange={vi.fn()}
          onNavigateRange={vi.fn()}
          onResetToToday={vi.fn()}
          nowMs={Date.parse("2026-12-10T00:00:00Z")}
        />
      </QueryClientProvider>
    )

    expect(html).toContain(m.project_gantt_empty_state())
  })
})
