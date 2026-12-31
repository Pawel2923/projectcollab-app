import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { UserContext } from "@/features/authentication"
import { organizationKeys } from "@/features/organizations"
import { projectKeys } from "@/features/projects"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import { issueKeys } from "../../../application/issue-keys"
import type {
  IssueComment,
  IssueDetail,
  IssueStatus,
  IssueType,
  ProjectSprint,
} from "../../../domain/models/issue"
import { formatIssuePriorityLabel } from "../../issue-labels"
import { IssueDetailsForm } from "./IssueDetailsForm"
import { IssueDetailsView } from "./IssueDetailsView"

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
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

const SAMPLE_ISSUE: IssueDetail = {
  id: 42,
  iri: "/core-api/issues/42",
  projectId: 11,
  key: "WEB-42",
  title: "Implement dedicated issue details page",
  description: "Full edit forms, comments, and danger zone",
  statusIri: "/core-api/issue_statuses/1",
  statusId: 1,
  typeIri: "/core-api/issue_types/1",
  resolutionIri: null,
  priority: "high",
  estimatedMinutes: 120,
  loggedMinutes: 60,
  startDate: null,
  endDate: null,
  createdAt: "2026-12-01T10:00:00Z" as UtcIsoString,
  updatedAt: "2026-12-02T10:00:00Z" as UtcIsoString,
  reporter: {
    id: 1,
    iri: "/core-api/users/1",
    email: "admin@example.com",
    username: "Admin",
  },
  assignees: [],
  parentIssueIri: "/core-api/issues/10",
  sprintAssignments: [],
  isArchived: false,
  parentIssue: {
    id: 10,
    iri: "/core-api/issues/10",
    key: "WEB-10",
    title: "Parent epic",
    isArchived: false,
  },
  children: [
    {
      id: 43,
      iri: "/core-api/issues/43",
      key: "WEB-43",
      title: "Child subtask",
      isArchived: false,
    },
  ],
  relatedIssues: [
    {
      id: 44,
      iri: "/core-api/issues/44",
      key: "WEB-44",
      title: "Related work",
      isArchived: false,
    },
  ],
  relatedByIssues: [
    {
      id: 45,
      iri: "/core-api/issues/45",
      key: "WEB-45",
      title: "Incoming relation",
      isArchived: false,
    },
  ],
  attachments: [
    {
      id: 7,
      iri: "/core-api/attachments/7",
      type: "application/pdf",
      path: "design-spec-123.pdf",
      filename: "design-spec-123.pdf",
      pendingScan: false,
      uploadedAt: "2026-12-03T10:00:00Z" as UtcIsoString,
    },
  ],
}

const SAMPLE_STATUSES: readonly IssueStatus[] = [
  { id: 1, iri: "/core-api/issue_statuses/1", value: "In Progress" },
]

const SAMPLE_TYPES: readonly IssueType[] = [
  { id: 1, iri: "/core-api/issue_types/1", value: "Task" },
]

const SAMPLE_SPRINTS: readonly ProjectSprint[] = [
  {
    id: 5,
    iri: "/core-api/sprints/5",
    name: "Sprint 5",
    goal: "Deliver sprint assignment",
    status: "started",
    isArchived: false,
    startDate: "2026-12-01T10:00:00Z" as UtcIsoString,
    endDate: "2026-12-15T10:00:00Z" as UtcIsoString,
  },
]

const SAMPLE_COMMENTS: readonly IssueComment[] = [
  {
    id: 9,
    iri: "/core-api/comments/9",
    content: "First comment on this issue",
    createdAt: "2026-12-02T11:00:00Z" as UtcIsoString,
    updatedAt: null,
    isArchived: false,
    commenter: {
      id: 1,
      iri: "/core-api/users/1",
      email: "admin@example.com",
      username: "Admin",
    },
  },
]

function seedQueries(
  queryClient: QueryClient,
  role: "ADMIN" | "DEVELOPER" | "MEMBER" | "VIEWER",
  issue: IssueDetail = SAMPLE_ISSUE
) {
  queryClient.setQueryData(issueKeys.detail(issue.id), issue)
  queryClient.setQueryData(issueKeys.statuses(11), SAMPLE_STATUSES)
  queryClient.setQueryData(issueKeys.types(11), SAMPLE_TYPES)
  queryClient.setQueryData(issueKeys.resolutions(11), [])
  queryClient.setQueryData(issueKeys.sprints(11), SAMPLE_SPRINTS)
  queryClient.setQueryData(issueKeys.comments(issue.id), SAMPLE_COMMENTS)
  queryClient.setQueryData(projectKeys.members(11), [
    {
      id: 1,
      projectId: 11,
      member: { id: 1, email: "admin@example.com", username: "Admin" },
      role,
      isBlocked: false,
      joinedAt: "2026-12-01T10:00:00Z" as UtcIsoString,
    },
  ])
  queryClient.setQueryData(organizationKeys.members(1), [])
}

function renderView(queryClient: QueryClient) {
  return renderToString(
    <QueryClientProvider client={queryClient}>
      <UserContext.Provider
        value={{
          user: {
            id: 1,
            email: "admin@example.com",
            username: "Admin",
            roles: ["ROLE_USER"],
            isVerified: true,
          },
          setUser: () => {},
          isLoading: false,
          isLoggingOut: false,
          logout: async () => undefined,
        }}
      >
        <IssueDetailsView organizationId={1} projectId={11} issueId={42} />
      </UserContext.Provider>
    </QueryClientProvider>
  )
}

describe("IssueDetailsView", () => {
  it("renders a unified issue form, full-width comments after the form, and danger zone for project ADMIN", () => {
    const queryClient = createSeededQueryClient()
    seedQueries(queryClient, "ADMIN")

    const html = renderView(queryClient)

    expect(html).toContain("WEB-42")
    expect(html).toContain("Implement dedicated issue details page")
    expect(html).toContain(m.issue_detail_title_label())
    expect(html).toContain(m.issue_detail_description_label())
    expect(html).toContain('rows="6"')
    expect(html).toContain(m.issue_detail_status_label())
    expect(html).toContain(m.issue_detail_save_changes())
    expect(html).toContain(m.issue_comments_title())
    expect(html).toContain("First comment on this issue")
    expect(html).toContain(m.issue_danger_zone_title())

    const formCloseIndex = html.indexOf("</form>")
    const commentsIndex = html.indexOf(m.issue_comments_title())
    const dangerZoneIndex = html.indexOf(m.issue_danger_zone_title())
    expect(formCloseIndex).toBeGreaterThan(-1)
    expect(commentsIndex).toBeGreaterThan(formCloseIndex)
    expect(dangerZoneIndex).toBeGreaterThan(commentsIndex)
  })

  it("renders issue priority label once in header badge and once in priority select value", () => {
    const queryClient = createSeededQueryClient()
    seedQueries(queryClient, "ADMIN")

    const html = renderView(queryClient)
    const priorityLabel = formatIssuePriorityLabel("high")
    const occurrences = html.split(priorityLabel).length - 1

    expect(occurrences).toBe(2)
  })

  it("renders Danger Zone for project DEVELOPER", () => {
    const queryClient = createSeededQueryClient()
    seedQueries(queryClient, "DEVELOPER")

    const html = renderView(queryClient)

    expect(html).toContain(m.issue_detail_save_changes())
    expect(html).toContain(m.issue_danger_zone_title())
  })

  it("renders read-only state and hides danger zone and comment composer for VIEWER", () => {
    const queryClient = createSeededQueryClient()
    seedQueries(queryClient, "VIEWER")

    const html = renderView(queryClient)

    expect(html).toContain(m.issue_detail_read_only_notice())
    expect(html).not.toContain(m.issue_danger_zone_title())
    expect(html).not.toContain(m.issue_comment_add_submit())
    expect(html).not.toContain(m.issue_detail_save_changes())
    expect(html).not.toContain(m.issue_attachments_add())
    expect(html).not.toContain(
      m.issue_attachments_delete_aria({ filename: "design-spec-123.pdf" })
    )
    expect(html).toContain("design-spec-123.pdf")
    expect(html).toContain(
      m.issue_attachments_download_aria({ filename: "design-spec-123.pdf" })
    )
  })

  it("renders linking chips, child and inverse relations, and attachments with editor controls", () => {
    const queryClient = createSeededQueryClient()
    seedQueries(queryClient, "ADMIN")

    const html = renderView(queryClient)

    expect(html).toContain(m.issue_linking_parent_label())
    expect(html).toContain(m.issue_linking_related_label())
    expect(html).toContain("WEB-10")
    expect(html).toContain("WEB-44")
    expect(html).toContain("/organizations/1/projects/11/issues/10")
    expect(html).toContain("/organizations/1/projects/11/issues/44")

    expect(html).toContain(m.issue_relations_children_title())
    expect(html).toContain("WEB-43 – Child subtask")
    expect(html).toContain("/organizations/1/projects/11/issues/43")

    expect(html).toContain(m.issue_relations_inverse_title())
    expect(html).toContain("WEB-45 – Incoming relation")
    expect(html).toContain("/organizations/1/projects/11/issues/45")

    expect(html).toContain(m.issue_attachments_title())
    expect(html).toContain("design-spec-123.pdf")
    expect(html).toContain(m.issue_attachments_add())
    expect(html).toContain(
      m.issue_attachments_delete_aria({ filename: "design-spec-123.pdf" })
    )
  })

  it("hides danger zone for MEMBER while still allowing comments", () => {
    const queryClient = createSeededQueryClient()
    seedQueries(queryClient, "MEMBER")

    const html = renderView(queryClient)

    expect(html).not.toContain(m.issue_danger_zone_title())
    expect(html).toContain(m.issue_comment_add_submit())
    expect(html).not.toContain(m.issue_detail_save_changes())
  })

  it("renders attachments directly below description, followed by linking and relations slots", () => {
    const queryClient = createSeededQueryClient()
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <IssueDetailsForm
          projectId={11}
          issue={SAMPLE_ISSUE}
          statuses={SAMPLE_STATUSES}
          types={SAMPLE_TYPES}
          resolutions={[]}
          projectMembers={[]}
          canEdit={true}
          linkingSlot={<div>Linking Slot Content</div>}
          relationsSlot={<div>Relations Slot Content</div>}
          attachmentsSlot={<div>Attachments Slot Content</div>}
        />
      </QueryClientProvider>
    )

    const descIndex = html.indexOf("issue-detail-description")
    const attachmentsIndex = html.indexOf("Attachments Slot Content")
    const linkingIndex = html.indexOf("Linking Slot Content")
    const relationsIndex = html.indexOf("Relations Slot Content")

    expect(descIndex).toBeGreaterThan(-1)
    expect(attachmentsIndex).toBeGreaterThan(descIndex)
    expect(linkingIndex).toBeGreaterThan(attachmentsIndex)
    expect(relationsIndex).toBeGreaterThan(linkingIndex)

    const titleInput = html.match(
      /<input[^>]*id="issue-detail-title"[^>]*>/
    )?.[0]
    const estimatedInput = html.match(
      /<input[^>]*id="issue-prop-estimated"[^>]*>/
    )?.[0]
    const loggedInput = html.match(
      /<input[^>]*id="issue-prop-logged"[^>]*>/
    )?.[0]

    expect(titleInput).toBeDefined()
    expect(titleInput).toContain('name="issue-detail-title"')
    expect(titleInput).toContain('autoComplete="off"')
    expect(titleInput).toContain('data-1p-ignore="true"')
    expect(html).not.toContain('name="title"')
    expect(estimatedInput).toContain('autoComplete="off"')
    expect(loggedInput).toContain('autoComplete="off"')
  })

  it("renders not-found error state when issue belongs to another project", () => {
    const queryClient = createSeededQueryClient()
    seedQueries(queryClient, "ADMIN", { ...SAMPLE_ISSUE, projectId: 999 })

    const html = renderView(queryClient)

    expect(html).toContain(m.issue_detail_not_found_title())
  })

  it("navigates back to board, list, sprints, or summary depending on entry source", () => {
    const queryClient = createSeededQueryClient()
    seedQueries(queryClient, "ADMIN")

    const renderWithSource = (from?: "board" | "list" | "sprints") =>
      renderToString(
        <UserContext.Provider
          value={{
            user: {
              id: 1,
              email: "admin@example.com",
              username: "Admin",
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
            <IssueDetailsView
              organizationId={1}
              projectId={11}
              issueId={42}
              from={from}
            />
          </QueryClientProvider>
        </UserContext.Provider>
      )

    const boardHtml = renderWithSource("board")
    expect(boardHtml).toContain(m.issue_detail_back_to_board())
    expect(boardHtml).toContain('href="/organizations/1/projects/11/table"')

    const listHtml = renderWithSource("list")
    expect(listHtml).toContain(m.issue_detail_back_to_list())
    expect(listHtml).toContain('href="/organizations/1/projects/11/list"')

    const sprintsHtml = renderWithSource("sprints")
    expect(sprintsHtml).toContain(m.issue_detail_back_to_sprints())
    expect(sprintsHtml).toContain('href="/organizations/1/projects/11/sprints"')

    const directHtml = renderWithSource(undefined)
    expect(directHtml).toContain(m.issue_detail_back_to_summary())
    expect(directHtml).toContain('href="/organizations/1/projects/11/summary"')
  })

  it("renders sprint assignment controls for ADMIN and read-only sprint display for DEVELOPER and VIEWER", () => {
    const assignedIssue: IssueDetail = {
      ...SAMPLE_ISSUE,
      sprintAssignments: [
        {
          id: 99,
          sprintId: 5,
          sprintIri: "/core-api/sprints/5",
          isArchived: false,
        },
      ],
    }

    const adminClient = createSeededQueryClient()
    seedQueries(adminClient, "ADMIN", assignedIssue)
    const adminHtml = renderView(adminClient)
    expect(adminHtml).toContain("Sprint 5")
    expect(adminHtml).toContain(m.issue_detail_sprint_change())
    expect(adminHtml).toContain(
      m.issue_detail_sprint_remove_aria({ name: "Sprint 5" })
    )

    const developerClient = createSeededQueryClient()
    seedQueries(developerClient, "DEVELOPER", assignedIssue)
    const developerHtml = renderView(developerClient)
    expect(developerHtml).toContain("Sprint 5")
    expect(developerHtml).toContain(m.issue_detail_save_changes())
    expect(developerHtml).not.toContain(m.issue_detail_sprint_change())
    expect(developerHtml).not.toContain(m.issue_detail_sprint_assign())
    expect(developerHtml).not.toContain(
      m.issue_detail_sprint_remove_aria({ name: "Sprint 5" })
    )

    const viewerClient = createSeededQueryClient()
    seedQueries(viewerClient, "VIEWER", SAMPLE_ISSUE)
    const viewerHtml = renderView(viewerClient)
    expect(viewerHtml).toContain(m.issue_detail_sprint_unassigned())
    expect(viewerHtml).not.toContain(m.issue_detail_sprint_assign())
  })
})
