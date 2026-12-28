import { describe, expect, it, vi } from "vitest"
import { ok } from "@/shared/result"
import type { UtcIsoString } from "@/shared/datetime"
import type { BoardIssue, ProjectSprint } from "../../domain/models/issue"
import type { IssueSprintAssignmentGatewayPort } from "../../domain/ports/issue-gateway.port"
import { MoveIssueToSprintUseCase } from "./move-issue-to-sprint.use-case"

const CREATED_AT = "2026-12-01T10:00:00Z" as UtcIsoString

function makeIssue(
  sprintAssignments: BoardIssue["sprintAssignments"] = [],
  overrides: Partial<BoardIssue> = {}
): BoardIssue {
  return {
    id: 101,
    iri: "/core-api/issues/101",
    key: "WEB-101",
    title: "Move this issue",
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
    reporter: null,
    assignees: [],
    parentIssueIri: null,
    isArchived: false,
    sprintAssignments,
    ...overrides,
  }
}

function makeSprint(overrides: Partial<ProjectSprint> = {}): ProjectSprint {
  return {
    id: 6,
    iri: "/core-api/sprints/6",
    name: "Sprint 6",
    goal: null,
    status: "created",
    isArchived: false,
    startDate: null,
    endDate: null,
    ...overrides,
  }
}

function createGateway(projectIssues: readonly BoardIssue[] = []) {
  return {
    listProjectIssues: vi.fn().mockResolvedValue(ok(projectIssues)),
    createIssueSprint: vi.fn().mockResolvedValue(
      ok({
        id: 32,
        sprintId: 6,
        sprintIri: "/core-api/sprints/6",
        isArchived: false,
      })
    ),
    deleteIssueSprint: vi.fn().mockResolvedValue(ok()),
  } satisfies IssueSprintAssignmentGatewayPort
}

describe("MoveIssueToSprintUseCase", () => {
  it("moves a parent and all active descendants into the target sprint", async () => {
    const parent = makeIssue([
      {
        id: 27,
        sprintId: 5,
        sprintIri: "/core-api/sprints/5",
        isArchived: false,
      },
    ])
    const child = makeIssue([], {
      id: 102,
      iri: "/core-api/issues/102",
      key: "WEB-102",
      parentIssueIri: parent.iri,
    })
    const grandchild = makeIssue(
      [
        {
          id: 28,
          sprintId: 5,
          sprintIri: "/core-api/sprints/5",
          isArchived: false,
        },
      ],
      {
        id: 103,
        iri: "/core-api/issues/103",
        key: "WEB-103",
        parentIssueIri: child.iri,
      }
    )
    const gateway = createGateway([child, grandchild])
    const useCase = new MoveIssueToSprintUseCase(gateway)

    const result = await useCase.execute({
      projectId: 11,
      issue: parent,
      targetSprint: makeSprint(),
      sourceSprintId: 5,
    })

    expect(result).toEqual(ok())
    expect(gateway.createIssueSprint).toHaveBeenCalledTimes(3)
    expect(gateway.createIssueSprint).toHaveBeenNthCalledWith(1, {
      issueIri: parent.iri,
      sprintIri: "/core-api/sprints/6",
    })
    expect(gateway.createIssueSprint).toHaveBeenNthCalledWith(2, {
      issueIri: child.iri,
      sprintIri: "/core-api/sprints/6",
    })
    expect(gateway.createIssueSprint).toHaveBeenNthCalledWith(3, {
      issueIri: grandchild.iri,
      sprintIri: "/core-api/sprints/6",
    })
    expect(gateway.deleteIssueSprint).toHaveBeenCalledWith(27)
    expect(gateway.deleteIssueSprint).toHaveBeenCalledWith(28)
  })

  it("moves a parent and its descendants to the product backlog", async () => {
    const parent = makeIssue([
      {
        id: 27,
        sprintId: 5,
        sprintIri: "/core-api/sprints/5",
        isArchived: false,
      },
    ])
    const child = makeIssue(
      [
        {
          id: 28,
          sprintId: 6,
          sprintIri: "/core-api/sprints/6",
          isArchived: false,
        },
      ],
      {
        id: 102,
        iri: "/core-api/issues/102",
        key: "WEB-102",
        parentIssueIri: parent.iri,
      }
    )
    const gateway = createGateway([child])
    const useCase = new MoveIssueToSprintUseCase(gateway)

    const result = await useCase.execute({
      projectId: 11,
      issue: parent,
      targetSprint: null,
      sourceSprintId: 5,
    })

    expect(result).toEqual(ok())
    expect(gateway.createIssueSprint).not.toHaveBeenCalled()
    expect(gateway.deleteIssueSprint).toHaveBeenCalledTimes(2)
    expect(gateway.deleteIssueSprint).toHaveBeenCalledWith(27)
    expect(gateway.deleteIssueSprint).toHaveBeenCalledWith(28)
  })

  it("creates the target membership and removes the source membership", async () => {
    const gateway = createGateway()
    const useCase = new MoveIssueToSprintUseCase(gateway)
    const issue = makeIssue([
      {
        id: 27,
        sprintId: 5,
        sprintIri: "/core-api/sprints/5",
        isArchived: false,
      },
    ])

    const result = await useCase.execute({
      projectId: 11,
      issue,
      targetSprint: makeSprint(),
      sourceSprintId: 5,
    })

    expect(result).toEqual(ok())
    expect(gateway.createIssueSprint).toHaveBeenCalledWith({
      issueIri: issue.iri,
      sprintIri: "/core-api/sprints/6",
    })
    expect(gateway.deleteIssueSprint).toHaveBeenCalledWith(27)
    expect(gateway.createIssueSprint.mock.invocationCallOrder[0]).toBeLessThan(
      gateway.deleteIssueSprint.mock.invocationCallOrder[0] ?? Infinity
    )
  })

  it("does not create a duplicate target membership when moving from another sprint", async () => {
    const gateway = createGateway()
    const useCase = new MoveIssueToSprintUseCase(gateway)
    const issue = makeIssue([
      {
        id: 27,
        sprintId: 5,
        sprintIri: "/core-api/sprints/5",
        isArchived: false,
      },
      {
        id: 28,
        sprintId: 6,
        sprintIri: "/core-api/sprints/6",
        isArchived: false,
      },
    ])

    const result = await useCase.execute({
      projectId: 11,
      issue,
      targetSprint: makeSprint(),
      sourceSprintId: 5,
    })

    expect(result).toEqual(ok())
    expect(gateway.createIssueSprint).not.toHaveBeenCalled()
    expect(gateway.deleteIssueSprint).toHaveBeenCalledWith(27)
  })

  it("does not assign an issue to a completed or archived sprint", async () => {
    const gateway = createGateway()
    const useCase = new MoveIssueToSprintUseCase(gateway)

    const completedResult = await useCase.execute({
      projectId: 11,
      issue: makeIssue(),
      targetSprint: makeSprint({ status: "completed" }),
      sourceSprintId: null,
    })
    const archivedResult = await useCase.execute({
      projectId: 11,
      issue: makeIssue(),
      targetSprint: makeSprint({ isArchived: true }),
      sourceSprintId: null,
    })

    expect(completedResult.ok).toBe(false)
    expect(archivedResult.ok).toBe(false)
    expect(gateway.createIssueSprint).not.toHaveBeenCalled()
  })

  it("does not create a duplicate membership when dropped on its current sprint", async () => {
    const gateway = createGateway()
    const useCase = new MoveIssueToSprintUseCase(gateway)
    const issue = makeIssue([
      {
        id: 27,
        sprintId: 6,
        sprintIri: "/core-api/sprints/6",
        isArchived: false,
      },
    ])

    const result = await useCase.execute({
      projectId: 11,
      issue,
      targetSprint: makeSprint(),
      sourceSprintId: 6,
    })

    expect(result).toEqual(ok())
    expect(gateway.createIssueSprint).not.toHaveBeenCalled()
    expect(gateway.deleteIssueSprint).not.toHaveBeenCalled()
  })
})
