import { describe, expect, it, vi } from "vitest"
import { err, ok } from "@/shared/result"
import { createForbiddenIssueError } from "../../domain/errors/issue-error"
import type { BoardIssue, ProjectSprint } from "../../domain/models/issue"
import type { IssueGatewayPort } from "../../domain/ports/issue-gateway.port"
import {
  ArchiveProjectSprintUseCase,
  ListBacklogIssuesUseCase,
  ListSprintIssuesUseCase,
  UpdateProjectSprintStatusUseCase,
} from "./sprint-settings.use-cases"

function makeGatewayMock(
  overrides: Partial<IssueGatewayPort> = {}
): IssueGatewayPort {
  return {
    listProjectIssues: vi.fn(),
    getIssue: vi.fn(),
    createIssue: vi.fn(),
    updateIssue: vi.fn(),
    updateIssueStatus: vi.fn(),
    archiveIssue: vi.fn(),
    uploadIssueAttachment: vi.fn(),
    downloadIssueAttachment: vi.fn(),
    deleteIssueAttachment: vi.fn(),
    listIssueComments: vi.fn(),
    createIssueComment: vi.fn(),
    updateIssueComment: vi.fn(),
    archiveIssueComment: vi.fn(),
    listIssueStatuses: vi.fn(),
    createIssueStatus: vi.fn(),
    updateIssueStatusLabel: vi.fn(),
    deleteIssueStatus: vi.fn(),
    listIssueTypes: vi.fn(),
    createIssueType: vi.fn(),
    updateIssueTypeLabel: vi.fn(),
    deleteIssueType: vi.fn(),
    listIssueResolutions: vi.fn(),
    listProjectSprints: vi.fn(),
    createProjectSprint: vi.fn(),
    createIssueSprint: vi.fn(),
    deleteIssueSprint: vi.fn(),
    updateSprintStatus: vi.fn(),
    archiveProjectSprint: vi.fn(),
    listSprintIssues: vi.fn(),
    listBacklogIssues: vi.fn(),
    ...overrides,
  }
}

describe("Sprint use cases", () => {
  it("updates sprint status through the gateway", async () => {
    const updatedSprint = {
      id: 7,
      iri: "/core-api/sprints/7",
      name: "Sprint 7",
      goal: null,
      status: "completed",
      isArchived: false,
      startDate: null,
      endDate: null,
    } as ProjectSprint

    const updateSprintStatus = vi.fn().mockResolvedValueOnce(ok(updatedSprint))
    const useCase = new UpdateProjectSprintStatusUseCase(
      makeGatewayMock({ updateSprintStatus })
    )

    const result = await useCase.execute({ sprintId: 7, status: "completed" })

    expect(updateSprintStatus).toHaveBeenCalledWith({
      sprintId: 7,
      status: "completed",
    })
    expect(result).toEqual(ok(updatedSprint))
  })

  it("archives a sprint through the gateway and propagates errors", async () => {
    const forbidden = createForbiddenIssueError("Forbidden")
    const archiveProjectSprint = vi
      .fn()
      .mockResolvedValueOnce(ok(undefined))
      .mockResolvedValueOnce(err(forbidden))
    const useCase = new ArchiveProjectSprintUseCase(
      makeGatewayMock({ archiveProjectSprint })
    )

    expect(await useCase.execute(9)).toEqual(ok(undefined))
    expect(await useCase.execute(10)).toEqual(err(forbidden))
    expect(archiveProjectSprint).toHaveBeenNthCalledWith(1, 9)
    expect(archiveProjectSprint).toHaveBeenNthCalledWith(2, 10)
  })

  it("lists issues for a sprint and for the product backlog", async () => {
    const issues = [{ id: 1, key: "WEB-1", title: "Task" }] as BoardIssue[]
    const listSprintIssues = vi.fn().mockResolvedValueOnce(ok(issues))
    const listBacklogIssues = vi.fn().mockResolvedValueOnce(ok(issues))
    const gateway = makeGatewayMock({ listSprintIssues, listBacklogIssues })

    const sprintUseCase = new ListSprintIssuesUseCase(gateway)
    const backlogUseCase = new ListBacklogIssuesUseCase(gateway)

    expect(await sprintUseCase.execute(11, "/core-api/sprints/7")).toEqual(
      ok(issues)
    )
    expect(listSprintIssues).toHaveBeenCalledWith(11, "/core-api/sprints/7")

    expect(await backlogUseCase.execute(11)).toEqual(ok(issues))
    expect(listBacklogIssues).toHaveBeenCalledWith(11)
  })
})
