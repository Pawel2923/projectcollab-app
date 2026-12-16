import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { UserContext } from "@/features/authentication"
import { organizationKeys } from "@/features/organizations"
import { projectKeys, type ProjectRoleValue } from "@/features/projects"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import { issueKeys } from "../../../application/issue-keys"
import type {
  BoardIssue,
  IssueResolution,
  IssueStatus,
  ProjectSprint,
} from "../../../domain/models/issue"
import { SprintsView } from "./SprintsView"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    search,
    children,
    ...props
  }: {
    to: string
    params?: Record<string, string>
    search?: Record<string, string>
    children?: React.ReactNode
    [key: string]: unknown
  }) => {
    const path = to.replace(
      /\$(\w+)/g,
      (_, key: string) => params?.[key] ?? `$${key}`
    )
    const query = search ? `?${new URLSearchParams(search).toString()}` : ""
    return (
      <a href={`${path}${query}`} {...props}>
        {children}
      </a>
    )
  },
  useNavigate: () => vi.fn(),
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

const CREATED_AT = "2026-12-01T10:00:00Z" as UtcIsoString

const STATUSES: readonly IssueStatus[] = [
  { id: 1, iri: "/core-api/issue_statuses/1", value: "To Do" },
  { id: 2, iri: "/core-api/issue_statuses/2", value: "In Progress" },
]

const RESOLUTIONS: readonly IssueResolution[] = [
  { id: 1, iri: "/core-api/resolutions/1", value: "Done" },
]

const ACTIVE_SPRINT: ProjectSprint = {
  id: 5,
  iri: "/core-api/sprints/5",
  name: "Sprint 1",
  goal: "Ship sprints view",
  status: "started",
  isArchived: false,
  startDate: "2026-12-01T00:00:00Z" as UtcIsoString,
  endDate: "2026-12-14T00:00:00Z" as UtcIsoString,
  createdAt: CREATED_AT,
  updatedAt: null,
}

const CREATED_SPRINT: ProjectSprint = {
  id: 6,
  iri: "/core-api/sprints/6",
  name: "Sprint 2",
  goal: "Next iteration",
  status: "created",
  isArchived: false,
  startDate: "2026-12-15T00:00:00Z" as UtcIsoString,
  endDate: "2026-12-28T00:00:00Z" as UtcIsoString,
  createdAt: CREATED_AT,
  updatedAt: null,
}

const COMPLETED_SPRINT: ProjectSprint = {
  id: 7,
  iri: "/core-api/sprints/7",
  name: "Sprint 0",
  goal: "Initial setup",
  status: "completed",
  isArchived: false,
  startDate: null,
  endDate: null,
  createdAt: CREATED_AT,
  updatedAt: null,
}

const ARCHIVED_SPRINT: ProjectSprint = {
  id: 8,
  iri: "/core-api/sprints/8",
  name: "Old Sprint",
  goal: null,
  status: "completed",
  isArchived: true,
  startDate: null,
  endDate: null,
  createdAt: CREATED_AT,
  updatedAt: null,
}

function makeIssue(overrides: Partial<BoardIssue> = {}): BoardIssue {
  return {
    id: 101,
    iri: "/core-api/issues/101",
    key: "WEB-1",
    title: "Sprint issue",
    description: null,
    statusIri: "/core-api/issue_statuses/1",
    statusId: 1,
    typeIri: "/core-api/issue_types/1",
    resolutionIri: null,
    priority: "high",
    estimatedMinutes: null,
    loggedMinutes: null,
    startDate: null,
    endDate: null,
    createdAt: CREATED_AT,
    reporter: null,
    assignees: [],
    parentIssueIri: null,
    sprintAssignments: [],
    isArchived: false,
    ...overrides,
  }
}

function renderSprintsView({
  sprints,
  sprintIssuesBySprintId = {},
  backlogIssues = [],
  role = "SCRUM_MASTER",
}: {
  sprints: readonly ProjectSprint[]
  sprintIssuesBySprintId?: Record<number, readonly BoardIssue[]>
  backlogIssues?: readonly BoardIssue[]
  role?: ProjectRoleValue
}) {
  const queryClient = createSeededQueryClient()
  queryClient.setQueryData(issueKeys.sprints(11), sprints)
  queryClient.setQueryData(issueKeys.statuses(11), STATUSES)
  queryClient.setQueryData(issueKeys.resolutions(11), RESOLUTIONS)
  queryClient.setQueryData(issueKeys.backlogIssues(11), backlogIssues)
  for (const [sprintId, issues] of Object.entries(sprintIssuesBySprintId)) {
    queryClient.setQueryData(
      issueKeys.sprintIssues(11, Number(sprintId)),
      issues
    )
  }
  queryClient.setQueryData(projectKeys.members(11), [
    {
      id: 1,
      projectId: 11,
      role,
      isBlocked: false,
      joinedAt: CREATED_AT,
      member: {
        id: 10,
        email: "lead@example.com",
        username: "lead",
      },
    },
  ])
  queryClient.setQueryData(organizationKeys.members(1), [])

  return renderToString(
    <QueryClientProvider client={queryClient}>
      <UserContext.Provider
        value={{
          user: {
            id: 10,
            email: "lead@example.com",
            username: "lead",
            roles: ["ROLE_USER"],
            isVerified: true,
          },
          setUser: () => {},
          isLoading: false,
          isLoggingOut: false,
          logout: async () => undefined,
        }}
      >
        <SprintsView organizationId={1} projectId={11} />
      </UserContext.Provider>
    </QueryClientProvider>
  )
}

describe("SprintsView", () => {
  it("renders grouped sprints, sprint backlog with from=sprints links, product backlog, and management controls for SCRUM_MASTER", () => {
    const html = renderSprintsView({
      sprints: [
        ACTIVE_SPRINT,
        CREATED_SPRINT,
        COMPLETED_SPRINT,
        ARCHIVED_SPRINT,
      ],
      sprintIssuesBySprintId: {
        5: [makeIssue({ id: 101, key: "WEB-1", title: "Active sprint task" })],
        6: [],
      },
      backlogIssues: [
        makeIssue({ id: 202, key: "WEB-2", title: "Unassigned backlog task" }),
      ],
      role: "SCRUM_MASTER",
    })

    expect(html).toContain(m.sprints_page_title())
    expect(html).toContain(m.sprints_add_button())
    expect(html).toContain(m.sprints_section_active())
    expect(html).toContain(m.sprints_section_created())
    expect(html).toContain(m.sprints_section_completed())
    expect(html).toContain(m.sprints_section_archived())
    expect(html).toContain("Sprint 1")
    expect(html).toContain("Ship sprints view")
    expect(html).toContain("Sprint 2")
    expect(html).toContain("Active sprint task")
    expect(html).toContain("Unassigned backlog task")
    expect(html).toContain(
      'href="/organizations/1/projects/11/issues/101?from=sprints"'
    )
    expect(html).toContain(
      'href="/organizations/1/projects/11/issues/202?from=sprints"'
    )
    expect(html).toContain(m.sprints_status_select_aria())
    expect(html).toContain(m.sprints_actions_menu_aria())
  })

  it("renders activate sprint trigger when no sprint is active and a created sprint exists", () => {
    const html = renderSprintsView({
      sprints: [CREATED_SPRINT],
      sprintIssuesBySprintId: { 6: [] },
      role: "ADMIN",
    })

    expect(html).toContain(m.sprints_empty_active())
    expect(html).toContain(m.sprints_activate_button())
  })

  it("shows sprint drag handles and enabled targets to sprint managers", () => {
    const html = renderSprintsView({
      sprints: [
        ACTIVE_SPRINT,
        CREATED_SPRINT,
        COMPLETED_SPRINT,
        ARCHIVED_SPRINT,
      ],
      sprintIssuesBySprintId: {
        5: [makeIssue({ id: 101, key: "WEB-1" })],
        6: [],
        7: [],
        8: [],
      },
      backlogIssues: [makeIssue({ id: 202, key: "WEB-2" })],
      role: "SCRUM_MASTER",
    })

    expect(html).toContain(m.sprints_issue_drag_handle_aria({ key: "WEB-1" }))
    expect(html).toContain(m.sprints_issue_drag_handle_aria({ key: "WEB-2" }))
    expect(html).toContain('data-sprint-drop-target="5"')
    expect(html).toContain('data-sprint-drop-target="6"')
    expect(html).toContain('data-drop-enabled="true"')
    expect(html).toMatch(
      /data-testid="product-backlog-drop-target" data-drop-enabled="true"/
    )
  })

  it("hides sprint creation, activation, status select, and actions menu for VIEWER role", () => {
    const html = renderSprintsView({
      sprints: [CREATED_SPRINT],
      sprintIssuesBySprintId: { 6: [] },
      backlogIssues: [],
      role: "VIEWER",
    })

    expect(html).toContain("Sprint 2")
    expect(html).toContain(m.sprints_product_backlog_heading())
    expect(html).not.toContain(m.sprints_add_button())
    expect(html).not.toContain(m.sprints_activate_button())
    expect(html).not.toContain(m.sprints_status_select_aria())
    expect(html).not.toContain(m.sprints_actions_menu_aria())
    expect(html).toMatch(
      /data-testid="product-backlog-drop-target" data-drop-enabled="false"/
    )
    expect(html).not.toContain(
      m.sprints_issue_drag_handle_aria({ key: "WEB-1" })
    )
  })

  it("renders empty sprints message while still displaying product backlog", () => {
    const html = renderSprintsView({
      sprints: [],
      backlogIssues: [
        makeIssue({ id: 303, key: "WEB-3", title: "Backlog only task" }),
      ],
    })

    expect(html).toContain(m.sprints_empty_all())
    expect(html).toContain("Backlog only task")
  })
})
