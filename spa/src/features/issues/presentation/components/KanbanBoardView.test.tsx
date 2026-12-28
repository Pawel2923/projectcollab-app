import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { UserContext } from "@/features/authentication"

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
import { projectKeys } from "@/features/projects"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import { issueKeys } from "../../application/issue-keys"
import type { BoardIssue, IssueStatus } from "../../domain/models/issue"
import { KanbanBoardView } from "./KanbanBoardView"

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
  { id: 1, iri: "/core-api/issue_statuses/1", value: "Do zrobienia" },
  { id: 2, iri: "/core-api/issue_statuses/2", value: "W trakcie" },
  { id: 3, iri: "/core-api/issue_statuses/3", value: "Gotowe" },
]

const ISSUES: readonly BoardIssue[] = [
  {
    id: 101,
    iri: "/core-api/issues/101",
    key: "WEB-1",
    title: "Implement Kanban board",
    description: null,
    statusIri: "/core-api/issue_statuses/2",
    statusId: 2,
    typeIri: "/core-api/issue_types/1",
    resolutionIri: null,
    priority: "high",
    estimatedMinutes: 150,
    loggedMinutes: 30,
    startDate: null,
    endDate: "2026-12-20T12:00:00Z" as UtcIsoString,
    createdAt: CREATED_AT,
    reporter: null,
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
]

describe("KanbanBoardView", () => {
  it("renders board header, filter/sort triggers, columns, issue cards, and empty column states", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(issueKeys.statuses(11), STATUSES)
    queryClient.setQueryData(issueKeys.boardIssues(11, [], []), ISSUES)
    queryClient.setQueryData(projectKeys.members(11), [
      {
        id: 1,
        iri: "/core-api/project_members/1",
        member: {
          id: 42,
          iri: "/core-api/users/42",
          email: "admin@example.com",
          username: "Admin",
        },
        role: "ADMIN",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
    ])

    const html = renderToString(
      <UserContext.Provider
        value={{
          user: {
            id: 42,
            email: "admin@example.com",
            username: "Admin",
            roles: ["ROLE_USER"],
            isVerified: true,
          },
          setUser: vi.fn(),
          isLoading: false,
          isLoggingOut: false,
          logout: vi.fn(),
        }}
      >
        <QueryClientProvider client={queryClient}>
          <KanbanBoardView organizationId={1} projectId={11} />
        </QueryClientProvider>
      </UserContext.Provider>
    )

    expect(html).toContain(m.kanban_page_title())
    expect(html).toContain(m.board_settings_button())
    expect(html).toContain(m.issues_filter_button())
    expect(html).toContain(m.issues_sort_button())
    expect(html).toContain("Do zrobienia")
    expect(html).toContain("W trakcie")
    expect(html).toContain("Gotowe")
    expect(html).toContain("WEB-1")
    expect(html).toContain("Implement Kanban board")
    expect(html).toContain("2h 30m")
    expect(html).toContain(m.issues_priority_high())
    expect(html).toContain('href="/organizations/1/projects/11/issues/101"')
    expect(html).toContain(m.kanban_column_empty())
  })

  it("hides board settings trigger for DEVELOPER and VIEWER, and shows it for SCRUM_MASTER", () => {
    const renderForRole = (role: "VIEWER" | "DEVELOPER" | "SCRUM_MASTER") => {
      const queryClient = createSeededQueryClient()
      queryClient.setQueryData(issueKeys.statuses(11), STATUSES)
      queryClient.setQueryData(issueKeys.boardIssues(11, [], []), ISSUES)
      queryClient.setQueryData(projectKeys.members(11), [
        {
          id: 1,
          iri: "/core-api/project_members/1",
          member: {
            id: 42,
            iri: "/core-api/users/42",
            email: "user@example.com",
            username: "User",
          },
          role,
          isBlocked: false,
          joinedAt: CREATED_AT,
        },
      ])

      return renderToString(
        <UserContext.Provider
          value={{
            user: {
              id: 42,
              email: "user@example.com",
              username: "User",
              roles: ["ROLE_USER"],
              isVerified: true,
            },
            setUser: vi.fn(),
            isLoading: false,
            isLoggingOut: false,
            logout: vi.fn(),
          }}
        >
          <QueryClientProvider client={queryClient}>
            <KanbanBoardView organizationId={1} projectId={11} />
          </QueryClientProvider>
        </UserContext.Provider>
      )
    }

    expect(renderForRole("VIEWER")).not.toContain(m.board_settings_button())
    expect(renderForRole("DEVELOPER")).not.toContain(m.board_settings_button())
    expect(renderForRole("SCRUM_MASTER")).toContain(m.board_settings_button())
  })

  it("renders empty statuses state when project has no statuses", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(issueKeys.statuses(11), [])
    queryClient.setQueryData(issueKeys.boardIssues(11, [], []), [])
    queryClient.setQueryData(issueKeys.sprints(11), [])

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <KanbanBoardView organizationId={1} projectId={11} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.kanban_empty_statuses())
    expect(html).not.toContain('data-testid="kanban-active-sprint"')
  })

  it("displays the linked active sprint banner when the project has an active sprint", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(issueKeys.statuses(11), STATUSES)
    queryClient.setQueryData(issueKeys.boardIssues(11, [], []), ISSUES)
    queryClient.setQueryData(issueKeys.sprints(11), [
      {
        id: 1,
        iri: "/core-api/sprints/1",
        name: "Sprint 1",
        goal: "Deliver Kanban board",
        status: "started",
        isArchived: false,
        startDate: "2026-12-01T09:00:00Z" as UtcIsoString,
        endDate: "2026-12-14T17:00:00Z" as UtcIsoString,
      },
    ])

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <KanbanBoardView organizationId={1} projectId={11} />
      </QueryClientProvider>
    )

    expect(html).toContain('data-testid="kanban-active-sprint"')
    expect(html).toContain("Sprint 1")
    expect(html).toContain("Deliver Kanban board")
  })

  it("shows the Add issue trigger for DEVELOPER+ members and hides it for EDITOR/VIEWER", () => {
    const devClient = createSeededQueryClient()
    devClient.setQueryData(issueKeys.statuses(11), STATUSES)
    devClient.setQueryData(issueKeys.boardIssues(11, [], []), ISSUES)
    devClient.setQueryData(projectKeys.members(11), [
      {
        id: 1,
        projectId: 11,
        member: { id: 42, email: "dev@example.com", username: "Dev" },
        role: "DEVELOPER",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
    ])

    const devHtml = renderToString(
      <QueryClientProvider client={devClient}>
        <UserContext.Provider
          value={{
            user: {
              id: 42,
              email: "dev@example.com",
              username: "Dev",
              roles: ["ROLE_USER"],
              isVerified: true,
            },
            setUser: () => {},
            isLoading: false,
            isLoggingOut: false,
            logout: async () => undefined,
          }}
        >
          <KanbanBoardView organizationId={1} projectId={11} />
        </UserContext.Provider>
      </QueryClientProvider>
    )

    expect(devHtml).toContain(m.issue_create_button())

    const editorClient = createSeededQueryClient()
    editorClient.setQueryData(issueKeys.statuses(11), STATUSES)
    editorClient.setQueryData(issueKeys.boardIssues(11, [], []), ISSUES)
    editorClient.setQueryData(projectKeys.members(11), [
      {
        id: 2,
        projectId: 11,
        member: { id: 42, email: "editor@example.com", username: "Editor" },
        role: "EDITOR",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
    ])

    const editorHtml = renderToString(
      <QueryClientProvider client={editorClient}>
        <UserContext.Provider
          value={{
            user: {
              id: 42,
              email: "editor@example.com",
              username: "Editor",
              roles: ["ROLE_USER"],
              isVerified: true,
            },
            setUser: () => {},
            isLoading: false,
            isLoggingOut: false,
            logout: async () => undefined,
          }}
        >
          <KanbanBoardView organizationId={1} projectId={11} />
        </UserContext.Provider>
      </QueryClientProvider>
    )

    expect(editorHtml).not.toContain(m.issue_create_button())
  })
})
