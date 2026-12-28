import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import type { IssueDetail, ProjectSprint } from "../../../domain/models/issue"
import { formatSprintStatusLabel } from "../../issue-labels"
import {
  IssueSprintField,
  type IssueSprintFieldProps,
} from "./IssueSprintField"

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

const CREATED_AT = "2026-12-01T10:00:00Z" as UtcIsoString

function makeIssue(overrides: Partial<IssueDetail> = {}): IssueDetail {
  return {
    id: 42,
    iri: "/core-api/issues/42",
    projectId: 11,
    key: "WEB-42",
    title: "Test issue",
    description: null,
    statusIri: "/core-api/issue_statuses/1",
    statusId: 1,
    typeIri: "/core-api/issue_types/1",
    resolutionIri: null,
    priority: "medium",
    estimatedMinutes: null,
    loggedMinutes: null,
    startDate: null,
    endDate: null,
    createdAt: CREATED_AT,
    updatedAt: null,
    reporter: null,
    assignees: [],
    parentIssueIri: null,
    sprintAssignments: [],
    isArchived: false,
    parentIssue: null,
    children: [],
    relatedIssues: [],
    relatedByIssues: [],
    attachments: [],
    ...overrides,
  }
}

function makeSprint(overrides: Partial<ProjectSprint> = {}): ProjectSprint {
  return {
    id: 5,
    iri: "/core-api/sprints/5",
    name: "Sprint 5",
    goal: "Ship issue sprint assignment",
    status: "started",
    isArchived: false,
    startDate: CREATED_AT,
    endDate: "2026-12-15T10:00:00Z" as UtcIsoString,
    ...overrides,
  }
}

function renderField(props: Partial<IssueSprintFieldProps> = {}) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
    },
  })

  return renderToString(
    <QueryClientProvider client={queryClient}>
      <IssueSprintField
        organizationId={1}
        projectId={11}
        issue={makeIssue()}
        sprints={[makeSprint()]}
        canManageSprints={true}
        {...props}
      />
    </QueryClientProvider>
  )
}

describe("IssueSprintField", () => {
  it("renders assigned sprint link, status badge, change trigger, and remove button for sprint managers", () => {
    const sprint = makeSprint({ id: 5, name: "Sprint 5", status: "started" })
    const html = renderField({
      issue: makeIssue({
        sprintAssignments: [
          {
            id: 99,
            sprintId: 5,
            sprintIri: "/core-api/sprints/5",
            isArchived: false,
          },
        ],
      }),
      sprints: [sprint],
      canManageSprints: true,
    })

    expect(html).toContain(m.issue_detail_sprint_label())
    expect(html).toContain("Sprint 5")
    expect(html).toContain("/organizations/1/projects/11/sprints")
    expect(html).toContain(formatSprintStatusLabel("started"))
    expect(html).toContain(m.issue_detail_sprint_change())
    expect(html).toContain(
      m.issue_detail_sprint_remove_aria({ name: "Sprint 5" })
    )
  })

  it("renders Product Backlog state and assign trigger when unassigned for sprint managers", () => {
    const html = renderField({
      issue: makeIssue({ sprintAssignments: [] }),
      sprints: [makeSprint()],
      canManageSprints: true,
    })

    expect(html).toContain(m.issue_detail_sprint_unassigned())
    expect(html).toContain(m.issue_detail_sprint_assign())
  })

  it("hides assign, change, and remove controls when user cannot manage sprints", () => {
    const sprint = makeSprint({ id: 5, name: "Sprint 5", status: "started" })
    const html = renderField({
      issue: makeIssue({
        sprintAssignments: [
          {
            id: 99,
            sprintId: 5,
            sprintIri: "/core-api/sprints/5",
            isArchived: false,
          },
        ],
      }),
      sprints: [sprint],
      canManageSprints: false,
    })

    expect(html).toContain("Sprint 5")
    expect(html).toContain("/organizations/1/projects/11/sprints")
    expect(html).not.toContain(m.issue_detail_sprint_change())
    expect(html).not.toContain(m.issue_detail_sprint_assign())
    expect(html).not.toContain(
      m.issue_detail_sprint_remove_aria({ name: "Sprint 5" })
    )
  })

  it("renders loading copy when sprints are loading and none are cached yet", () => {
    const html = renderField({
      sprints: [],
      isLoadingSprints: true,
      canManageSprints: false,
    })

    expect(html).toContain(m.issue_detail_sprint_loading())
  })
})
