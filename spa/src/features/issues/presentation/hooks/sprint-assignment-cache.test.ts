import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { issueKeys } from "../../application/issue-keys"
import type { BoardIssue, ProjectSprint } from "../../domain/models/issue"
import {
  applyOptimisticSprintAssignment,
  restoreOptimisticSprintAssignment,
} from "./sprint-assignment-cache"

const sourceSprint: ProjectSprint = {
  id: 11,
  iri: "/core-api/project_sprints/11",
  name: "Current sprint",
  goal: null,
  status: "started",
  isArchived: false,
  startDate: null,
  endDate: null,
}

const targetSprint: ProjectSprint = {
  id: 12,
  iri: "/core-api/project_sprints/12",
  name: "Next sprint",
  goal: null,
  status: "created",
  isArchived: false,
  startDate: null,
  endDate: null,
}

function createIssue(
  id: number,
  overrides: Partial<BoardIssue> = {}
): BoardIssue {
  return {
    id,
    iri: `/core-api/issues/${id}`,
    key: `TEST-${id}`,
    title: `Issue ${id}`,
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
    ...overrides,
  }
}

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
}

describe("optimistic sprint assignment cache", () => {
  it("moves an issue subtree to the target sprint immediately and restores it on rollback", () => {
    const queryClient = createQueryClient()
    const parent = createIssue(1, {
      sprintAssignments: [
        {
          id: 101,
          sprintId: sourceSprint.id,
          sprintIri: sourceSprint.iri,
          isArchived: false,
        },
      ],
    })
    const child = createIssue(2, {
      parentIssueIri: parent.iri,
      sprintAssignments: [
        {
          id: 102,
          sprintId: sourceSprint.id,
          sprintIri: sourceSprint.iri,
          isArchived: false,
        },
        {
          id: 202,
          sprintId: 9,
          sprintIri: "/core-api/project_sprints/9",
          isArchived: true,
        },
      ],
    })
    const boardKey = issueKeys.boardIssues(3, [], [])
    const sourceKey = issueKeys.sprintIssues(3, sourceSprint.id)
    const targetKey = issueKeys.sprintIssues(3, targetSprint.id)
    const detailKey = issueKeys.detail(parent.id)
    queryClient.setQueryData(boardKey, [parent, child])
    queryClient.setQueryData(sourceKey, [parent, child])
    queryClient.setQueryData(targetKey, [])
    queryClient.setQueryData(detailKey, {
      ...parent,
      projectId: 3,
      updatedAt: null,
      parentIssue: null,
      children: [],
      relatedIssues: [],
      relatedByIssues: [],
      attachments: [],
    })

    const snapshot = applyOptimisticSprintAssignment(queryClient, {
      projectId: 3,
      issue: parent,
      targetSprint,
      sourceSprintId: sourceSprint.id,
    })

    expect(queryClient.getQueryData<readonly BoardIssue[]>(sourceKey)).toEqual(
      []
    )
    expect(
      queryClient
        .getQueryData<readonly BoardIssue[]>(boardKey)
        ?.map((issue) => issue.id)
    ).toEqual([parent.id, child.id])
    expect(
      queryClient.getQueryData<readonly BoardIssue[]>(boardKey)?.[0]
        ?.sprintAssignments
    ).toEqual([
      {
        id: -parent.id,
        sprintId: targetSprint.id,
        sprintIri: targetSprint.iri,
        isArchived: false,
      },
    ])
    expect(
      queryClient
        .getQueryData<readonly BoardIssue[]>(targetKey)
        ?.map((issue) => issue.id)
    ).toEqual([parent.id, child.id])
    expect(
      queryClient.getQueryData<readonly BoardIssue[]>(targetKey)?.[1]
        ?.sprintAssignments
    ).toEqual([
      {
        id: 202,
        sprintId: 9,
        sprintIri: "/core-api/project_sprints/9",
        isArchived: true,
      },
      {
        id: -child.id,
        sprintId: targetSprint.id,
        sprintIri: targetSprint.iri,
        isArchived: false,
      },
    ])

    restoreOptimisticSprintAssignment(queryClient, snapshot)

    expect(queryClient.getQueryData<readonly BoardIssue[]>(sourceKey)).toEqual([
      parent,
      child,
    ])
    expect(queryClient.getQueryData<readonly BoardIssue[]>(boardKey)).toEqual([
      parent,
      child,
    ])
    expect(queryClient.getQueryData<readonly BoardIssue[]>(targetKey)).toEqual(
      []
    )
    expect(queryClient.getQueryData(detailKey)).toMatchObject({
      id: parent.id,
      sprintAssignments: parent.sprintAssignments,
    })
  })

  it("moves issues from a sprint into Product Backlog and removes active assignments", () => {
    const queryClient = createQueryClient()
    const issue = createIssue(4, {
      sprintAssignments: [
        {
          id: 404,
          sprintId: sourceSprint.id,
          sprintIri: sourceSprint.iri,
          isArchived: false,
        },
      ],
    })
    const sourceKey = issueKeys.sprintIssues(3, sourceSprint.id)
    const backlogKey = issueKeys.backlogIssues(3)
    queryClient.setQueryData(sourceKey, [issue])
    queryClient.setQueryData(backlogKey, [])

    applyOptimisticSprintAssignment(queryClient, {
      projectId: 3,
      issue,
      targetSprint: null,
      sourceSprintId: sourceSprint.id,
    })

    expect(queryClient.getQueryData(sourceKey)).toEqual([])
    expect(queryClient.getQueryData<readonly BoardIssue[]>(backlogKey)).toEqual(
      [{ ...issue, sprintAssignments: [] }]
    )
  })
})
