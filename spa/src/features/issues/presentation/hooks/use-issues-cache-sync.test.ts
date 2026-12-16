import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"
import { projectKeys } from "@/features/projects"
import type { UtcIsoString } from "@/shared/datetime"
import { issueKeys } from "../../application/issue-keys"
import type { BoardIssue, IssueStatus } from "../../domain/models/issue"
import {
  applyOptimisticBoardMoveToCache,
  applyOptimisticReparentToCache,
  extractIssueIdFromMercurePayload,
  invalidateQueriesForIssueReparent,
  invalidateQueriesForIssueStatusMove,
  invalidateQueriesForProjectIssueEvent,
} from "./use-issues"

function createQueryClientWithFreshQueries() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5,
      },
    },
  })

  queryClient.setQueryData(issueKeys.boardIssues(2, [], []), [])
  queryClient.setQueryData(issueKeys.detail(4), { id: 4 })
  queryClient.setQueryData(issueKeys.detail(99), { id: 99 })
  queryClient.setQueryData(issueKeys.sprints(2), [])
  queryClient.setQueryData(projectKeys.overview(2), {
    issues: [],
    statuses: [],
  })

  return queryClient
}

describe("extractIssueIdFromMercurePayload", () => {
  it("extracts positive integer id from payload.id or payload['@id']", () => {
    expect(extractIssueIdFromMercurePayload({ id: 4 })).toBe(4)
    expect(
      extractIssueIdFromMercurePayload({ "@id": "/core-api/issues/42" })
    ).toBe(42)
  })

  it("returns null for non-issue or invalid payloads", () => {
    expect(extractIssueIdFromMercurePayload(null)).toBeNull()
    expect(extractIssueIdFromMercurePayload({ id: 0 })).toBeNull()
    expect(
      extractIssueIdFromMercurePayload({ "@id": "/core-api/sprints/5" })
    ).toBeNull()
  })
})

describe("issue cache invalidation after Kanban DnD and Mercure events", () => {
  it("invalidates the moved issue detail along with board and overview queries", () => {
    const queryClient = createQueryClientWithFreshQueries()

    invalidateQueriesForIssueStatusMove(queryClient, 2, 4)

    expect(
      queryClient.getQueryState(issueKeys.boardIssues(2, [], []))?.isInvalidated
    ).toBe(true)
    expect(
      queryClient.getQueryState(projectKeys.overview(2))?.isInvalidated
    ).toBe(true)
    expect(queryClient.getQueryState(issueKeys.detail(4))?.isInvalidated).toBe(
      true
    )
    expect(queryClient.getQueryState(issueKeys.detail(99))?.isInvalidated).toBe(
      false
    )
  })

  it("invalidates targeted issue detail when a Mercure issue payload includes an issue id", () => {
    const queryClient = createQueryClientWithFreshQueries()

    invalidateQueriesForProjectIssueEvent(queryClient, 2, {
      "@id": "/core-api/issues/4",
    })

    expect(queryClient.getQueryState(issueKeys.detail(4))?.isInvalidated).toBe(
      true
    )
    expect(queryClient.getQueryState(issueKeys.detail(99))?.isInvalidated).toBe(
      false
    )
    expect(
      queryClient.getQueryState(issueKeys.boardIssues(2, [], []))?.isInvalidated
    ).toBe(true)
    expect(queryClient.getQueryState(issueKeys.sprints(2))?.isInvalidated).toBe(
      true
    )
  })

  it("falls back to invalidating all cached issue details when Mercure payload has no issue id", () => {
    const queryClient = createQueryClientWithFreshQueries()

    invalidateQueriesForProjectIssueEvent(queryClient, 2, null)

    expect(queryClient.getQueryState(issueKeys.detail(4))?.isInvalidated).toBe(
      true
    )
    expect(queryClient.getQueryState(issueKeys.detail(99))?.isInvalidated).toBe(
      true
    )
  })

  it("applies optimistic board status moves synchronously for DragOverlay drop animation", () => {
    const queryClient = new QueryClient()
    const boardKey = issueKeys.boardIssues(2, [], [])
    const targetStatus: IssueStatus = {
      id: 3,
      iri: "/core-api/issue_statuses/3",
      value: "Done",
    }
    const initialIssues: readonly BoardIssue[] = [
      {
        id: 4,
        iri: "/core-api/issues/4",
        key: "D-4",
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
        createdAt: "2026-12-01T10:00:00Z" as UtcIsoString,
        reporter: null,
        assignees: [],
        parentIssueIri: null,
        sprintAssignments: [],
        isArchived: false,
      },
    ]

    queryClient.setQueryData(boardKey, initialIssues)

    const previous = applyOptimisticBoardMoveToCache(
      queryClient,
      boardKey,
      4,
      targetStatus
    )
    const updated = queryClient.getQueryData<readonly BoardIssue[]>(boardKey)

    expect(previous).toEqual(initialIssues)
    expect(updated?.[0]?.statusId).toBe(3)
    expect(updated?.[0]?.statusIri).toBe("/core-api/issue_statuses/3")
  })

  it("applies optimistic reparenting synchronously to the board issues cache", () => {
    const queryClient = new QueryClient()
    const boardKey = issueKeys.boardIssues(2, [], [])
    const initialIssues: readonly BoardIssue[] = [
      {
        id: 4,
        iri: "/core-api/issues/4",
        key: "D-4",
        title: "Child issue",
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
        createdAt: "2026-12-01T10:00:00Z" as UtcIsoString,
        reporter: null,
        assignees: [],
        parentIssueIri: null,
        sprintAssignments: [],
        isArchived: false,
      },
    ]

    queryClient.setQueryData(boardKey, initialIssues)

    const previous = applyOptimisticReparentToCache(
      queryClient,
      boardKey,
      4,
      "/core-api/issues/1"
    )
    const updated = queryClient.getQueryData<readonly BoardIssue[]>(boardKey)

    expect(previous).toEqual(initialIssues)
    expect(updated?.[0]?.parentIssueIri).toBe("/core-api/issues/1")
  })

  it("invalidates project issues, issue details, and project overview after reparenting", () => {
    const queryClient = createQueryClientWithFreshQueries()

    invalidateQueriesForIssueReparent(queryClient, 2)

    expect(
      queryClient.getQueryState(issueKeys.boardIssues(2, [], []))?.isInvalidated
    ).toBe(true)
    expect(queryClient.getQueryState(issueKeys.detail(4))?.isInvalidated).toBe(
      true
    )
    expect(queryClient.getQueryState(issueKeys.detail(99))?.isInvalidated).toBe(
      true
    )
    expect(
      queryClient.getQueryState(projectKeys.overview(2))?.isInvalidated
    ).toBe(true)
  })
})
