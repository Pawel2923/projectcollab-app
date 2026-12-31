import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { ok } from "@/shared/result"
import {
  createForbiddenIssueError,
  createIssueValidationError,
  createUnexpectedIssueError,
} from "../../domain/errors/issue-error"
import type { IssueStatus, IssueType } from "../../domain/models/issue"
import { applyCreateIssueError, CreateIssueForm } from "./CreateIssueForm"

const STATUSES: readonly IssueStatus[] = [
  { id: 1, iri: "/core-api/issue_statuses/1", value: "To Do" },
  { id: 2, iri: "/core-api/issue_statuses/2", value: "In Progress" },
]

const TYPES: readonly IssueType[] = [
  { id: 1, iri: "/core-api/issue_types/1", value: "TASK" },
  { id: 2, iri: "/core-api/issue_types/2", value: "BUG" },
]

describe("CreateIssueForm", () => {
  it("renders all legacy-parity form fields and submit/cancel controls", () => {
    const queryClient = new QueryClient()
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <CreateIssueForm
          projectId={11}
          statuses={STATUSES}
          types={TYPES}
          onSubmitIssue={async () =>
            ok({
              id: 1,
              iri: "/core-api/issues/1",
              key: "WEB-1",
              title: "Test",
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
              createdAt: "2026-12-07T10:00:00Z" as never,
              reporter: null,
              assignees: [],
              parentIssueIri: null,
              sprintAssignments: [],
              isArchived: false,
            })
          }
          onCancel={() => undefined}
        />
      </QueryClientProvider>
    )

    expect(html).toContain(m.issue_create_title_label())
    expect(html).toContain('id="create-issue-title"')
    expect(html).toContain('name="create-issue-title"')
    expect(html).toContain('autoComplete="off"')
    expect(html).toContain('data-1p-ignore="true"')
    expect(html).not.toContain('name="title"')
    expect(html).toContain(m.issue_create_type_label())
    expect(html).toContain(m.issue_create_status_label())
    expect(html).toContain(m.issue_create_priority_label())
    expect(html).toContain(m.issue_create_description_label())
    expect(html).toContain(m.issue_create_parent_label())
    expect(html).toContain(m.issue_create_related_label())
    expect(html).toContain(m.issue_create_submit())
    expect(html).toContain(m.issue_create_cancel())
  })

  it("maps API Platform field violations, forbidden, and unexpected errors", () => {
    const setError = vi.fn()

    applyCreateIssueError(
      createIssueValidationError(
        [
          { propertyPath: "title", message: "Title is required" },
          { propertyPath: "status", message: "Invalid status" },
        ],
        "Validation failed"
      ),
      setError
    )
    expect(setError).toHaveBeenCalledWith("title", {
      message: expect.any(String),
    })
    expect(setError).toHaveBeenCalledWith("statusId", {
      message: expect.any(String),
    })

    setError.mockClear()
    applyCreateIssueError(createForbiddenIssueError("Forbidden"), setError)
    expect(setError).toHaveBeenCalledWith("root", {
      message: m.issue_create_forbidden(),
    })

    setError.mockClear()
    applyCreateIssueError(createUnexpectedIssueError("Boom"), setError)
    expect(setError).toHaveBeenCalledWith("root", {
      message: m.issue_create_error(),
    })
  })
})
