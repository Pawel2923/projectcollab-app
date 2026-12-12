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
import type { UtcIsoString } from "@/shared/datetime"
import { projectKeys } from "../../application/project-keys"
import { ProjectOverviewView } from "./ProjectOverviewView"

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

describe("ProjectOverviewView", () => {
  it("renders KPI metrics, formatted time progress, status breakdown, upcoming deadlines, and high-priority tasks", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(projectKeys.overview(11), {
      statuses: [
        { id: 1, iri: "/core-api/issue_statuses/1", value: "W trakcie" },
        { id: 2, iri: "/core-api/issue_statuses/2", value: "Gotowe" },
      ],
      sprints: [],
      issues: [
        {
          id: 101,
          key: "WEB-1",
          title: "Launch SPA overview",
          statusIri: "/core-api/issue_statuses/1",
          priority: "critical",
          estimatedMinutes: 180,
          loggedMinutes: 90,
          startDate: null,
          endDate: "2026-12-01T10:00:00Z" as UtcIsoString,
          sprintIds: [],
        },
        {
          id: 102,
          key: "WEB-2",
          title: "Configure routes",
          statusIri: "/core-api/issue_statuses/2",
          priority: "low",
          estimatedMinutes: 60,
          loggedMinutes: 60,
          startDate: null,
          endDate: null,
          sprintIds: [],
        },
      ],
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ProjectOverviewView
          organizationId={1}
          projectId={11}
          nowMs={Date.parse("2026-12-07T12:00:00Z")}
        />
      </QueryClientProvider>
    )

    expect(html).toContain("50%")
    expect(html).toContain("63%")
    expect(html).toContain(
      m.project_overview_progress_time_summary({
        logged: "2h 30m",
        estimated: "4h",
      })
    )
    expect(html).toContain("W trakcie")
    expect(html).toContain("Gotowe")
    expect(html).toContain("WEB-1")
    expect(html).toContain("Launch SPA overview")
    expect(html).toContain('href="/organizations/1/projects/11/issues/101"')
    expect(html).toContain('dateTime="2026-12-01T10:00:00Z"')
    expect(html).toContain(m.project_overview_priority_critical())
  })

  it("renders empty states for statuses, deadlines, and high-priority tasks when project has no issues", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(projectKeys.overview(11), {
      statuses: [],
      sprints: [],
      issues: [],
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ProjectOverviewView organizationId={1} projectId={11} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.project_overview_statuses_empty())
    expect(html).toContain(m.project_overview_deadlines_empty())
    expect(html).toContain(m.project_overview_high_priority_empty())
    expect(html).not.toContain('data-slot="progress-indicator"')
    expect(html).not.toContain("bg-primary px-3")
    expect(html).toContain('aria-valuenow="0"')
    expect(html).toContain(">0%<")
  })

  it("does not apply horizontal padding to the progress fill bar when progress is between 1% and 5%", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(projectKeys.overview(11), {
      statuses: [
        { id: 1, iri: "/core-api/issue_statuses/1", value: "W trakcie" },
      ],
      issues: [
        {
          id: 101,
          key: "WEB-1",
          title: "Early work",
          statusIri: "/core-api/issue_statuses/1",
          priority: "medium",
          estimatedMinutes: 1000,
          loggedMinutes: 30,
          endDate: null,
        },
      ],
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ProjectOverviewView organizationId={1} projectId={11} />
      </QueryClientProvider>
    )

    expect(html).toContain('data-slot="progress-indicator"')
    expect(html).toContain('style="width:3%"')
    expect(html).not.toContain("bg-primary px-3")
  })
})
