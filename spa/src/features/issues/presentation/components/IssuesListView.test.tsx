import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { UserContext } from "@/features/authentication"
import { projectKeys } from "@/features/projects"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import { issueKeys } from "../../application/issue-keys"
import type {
  BoardIssue,
  IssueResolution,
  IssueStatus,
  ProjectSprint,
} from "../../domain/models/issue"
import { IssueListDragOverlayRow } from "./IssueListRow"
import { IssuesListTable } from "./IssuesListTable"
import { IssuesListView } from "./IssuesListView"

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
  goal: "Ship issue list",
  status: "started",
  isArchived: false,
  startDate: "2026-12-01T00:00:00Z" as UtcIsoString,
  endDate: "2026-12-14T00:00:00Z" as UtcIsoString,
}

const ISSUES: readonly BoardIssue[] = [
  {
    id: 101,
    iri: "/core-api/issues/101",
    key: "WEB-1",
    title: "Parent epic issue",
    description: "Top level description",
    statusIri: "/core-api/issue_statuses/2",
    statusId: 2,
    typeIri: "/core-api/issue_types/1",
    resolutionIri: "/core-api/resolutions/1",
    priority: "high",
    estimatedMinutes: 120,
    loggedMinutes: 60,
    startDate: null,
    endDate: "2026-12-20T12:00:00Z" as UtcIsoString,
    createdAt: CREATED_AT,
    reporter: {
      id: 3,
      iri: "/core-api/users/3",
      email: "reporter@example.com",
      username: "Jan",
    },
    assignees: [
      {
        id: 7,
        iri: "/core-api/users/7",
        email: "anna@example.com",
        username: "Anna",
      },
    ],
    parentIssueIri: null,
    sprintAssignments: [],
    isArchived: false,
  },
  {
    id: 102,
    iri: "/core-api/issues/102",
    key: "WEB-2",
    title: "Nested subtask issue",
    description: null,
    statusIri: "/core-api/issue_statuses/1",
    statusId: 1,
    typeIri: "/core-api/issue_types/1",
    resolutionIri: null,
    priority: "low",
    estimatedMinutes: null,
    loggedMinutes: null,
    startDate: null,
    endDate: null,
    createdAt: CREATED_AT,
    reporter: null,
    assignees: [],
    parentIssueIri: "/core-api/issues/101",
    sprintAssignments: [],
    isArchived: false,
  },
]

describe("IssuesListView", () => {
  it("renders page header, active sprint banner, table columns, top-level issue, and collapsed subtask expand control", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(issueKeys.statuses(11), STATUSES)
    queryClient.setQueryData(issueKeys.resolutions(11), RESOLUTIONS)
    queryClient.setQueryData(issueKeys.sprints(11), [ACTIVE_SPRINT])
    queryClient.setQueryData(issueKeys.boardIssues(11, [], []), ISSUES)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <IssuesListView organizationId={1} projectId={11} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.issues_list_page_title())
    expect(html).toContain("Sprint 1")
    expect(html).toContain(m.issues_filter_button())
    expect(html).toContain(m.issues_sort_button())
    expect(html).toContain(m.issues_list_col_issue())
    expect(html).toContain(m.issues_list_col_title())
    expect(html).toContain(m.issues_list_col_status())
    expect(html).toContain(m.issues_list_col_resolution())
    expect(html).toContain("WEB-1")
    expect(html).toContain("Parent epic issue")
    expect(html).toContain("In Progress")
    expect(html).toContain("Jan")
    expect(html).toContain("Done")
    expect(html).toContain('href="/organizations/1/projects/11/issues/101"')
    expect(html).toContain(m.issues_list_expand_row())
    // Child is collapsed by default
    expect(html).not.toContain("Nested subtask issue")
  })

  it("renders empty state when project has no issues", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(issueKeys.statuses(11), STATUSES)
    queryClient.setQueryData(issueKeys.resolutions(11), [])
    queryClient.setQueryData(issueKeys.sprints(11), [])
    queryClient.setQueryData(issueKeys.boardIssues(11, [], []), [])

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <IssuesListView organizationId={1} projectId={11} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.issues_list_empty())
  })

  it("shows drag handles and create button for editable users and hides them for read-only users", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(issueKeys.statuses(11), STATUSES)
    queryClient.setQueryData(issueKeys.resolutions(11), RESOLUTIONS)
    queryClient.setQueryData(issueKeys.sprints(11), [])
    queryClient.setQueryData(issueKeys.boardIssues(11, [], []), ISSUES)
    queryClient.setQueryData(projectKeys.members(11), [
      {
        id: 1,
        role: "DEVELOPER",
        isBlocked: false,
        member: { id: 7, email: "anna@example.com", username: "Anna" },
      },
    ])

    const editorHtml = renderToString(
      <UserContext.Provider
        value={{
          user: {
            id: 7,
            email: "anna@example.com",
            username: "Anna",
            roles: ["ROLE_USER"],
            isVerified: true,
          },
          setUser: () => {},
          isLoading: false,
          isLoggingOut: false,
          logout: async () => undefined,
        }}
      >
        <QueryClientProvider client={queryClient}>
          <IssuesListView organizationId={1} projectId={11} />
        </QueryClientProvider>
      </UserContext.Provider>
    )

    expect(editorHtml).toContain(
      m.issues_list_drag_handle_aria({ key: "WEB-1" })
    )
    expect(editorHtml).toContain(m.issue_create_button())

    const viewerHtml = renderToString(
      <UserContext.Provider
        value={{
          user: {
            id: 99,
            email: "viewer@example.com",
            username: "Viewer",
            roles: ["ROLE_USER"],
            isVerified: true,
          },
          setUser: () => {},
          isLoading: false,
          isLoggingOut: false,
          logout: async () => undefined,
        }}
      >
        <QueryClientProvider client={queryClient}>
          <IssuesListView organizationId={1} projectId={11} />
        </QueryClientProvider>
      </UserContext.Provider>
    )

    expect(viewerHtml).not.toContain(m.issue_create_button())
  })

  it("renders the root drop zone as a non-shifting overlay when dragging a child issue", () => {
    const html = renderToString(
      <IssuesListTable
        organizationId={1}
        projectId={11}
        issues={ISSUES}
        statuses={STATUSES}
        resolutions={RESOLUTIONS}
        expandedIssueIds={new Set([101])}
        onToggleExpand={() => undefined}
        canEdit
        allowReorder
        activeDropZone={null}
        activeDragIssue={ISSUES[1] ?? null}
      />
    )

    expect(html).toMatch(
      /data-testid="issue-list-root-drop-zone"[^>]*class="[^"]*absolute/
    )
  })

  it("renders rich drag overlay row styling with status, priority, due date, and assignees", () => {
    const html = renderToString(
      <IssueListDragOverlayRow issue={ISSUES[0]!} statusLabel="In Progress" />
    )

    expect(html).toContain("WEB-1")
    expect(html).toContain("Parent epic issue")
    expect(html).toContain("In Progress")
    expect(html).toContain(m.issues_priority_high())
    expect(html).toContain("border-l-primary")
    expect(html).toContain("Anna")
  })

  it("applies saved localStorage order when no sorting is active", () => {
    const queryClient = createSeededQueryClient()
    const twoTopLevelIssues: readonly BoardIssue[] = [
      ISSUES[0]!,
      {
        ...ISSUES[1]!,
        parentIssueIri: null,
      },
    ]
    queryClient.setQueryData(issueKeys.statuses(11), STATUSES)
    queryClient.setQueryData(issueKeys.resolutions(11), RESOLUTIONS)
    queryClient.setQueryData(issueKeys.sprints(11), [])
    queryClient.setQueryData(
      issueKeys.boardIssues(11, [], []),
      twoTopLevelIssues
    )

    const originalWindow = globalThis.window
    const store = new Map<string, string>([
      ["pc_issue_list_order_11", JSON.stringify([102, 101])],
    ])
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => store.set(key, value),
          removeItem: (key: string) => store.delete(key),
        },
      },
    })

    try {
      const html = renderToString(
        <QueryClientProvider client={queryClient}>
          <IssuesListView organizationId={1} projectId={11} />
        </QueryClientProvider>
      )

      expect(html).not.toContain('data-testid="issues-list-reorder-toggle"')
      expect(html).not.toContain('data-testid="issues-list-reset-order"')
      expect(html.indexOf("WEB-2")).toBeLessThan(html.indexOf("WEB-1"))
    } finally {
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: originalWindow,
      })
    }
  })
})
