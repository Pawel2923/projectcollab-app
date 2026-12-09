import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { err, ok } from "@/shared/result"
import { createForbiddenIssueError } from "../../domain/errors/issue-error"
import type { IssueGatewayPort } from "../../domain/ports/issue-gateway.port"
import {
  CreateIssueStatusUseCase,
  CreateIssueTypeUseCase,
  DeleteIssueStatusUseCase,
  UpdateIssueStatusLabelUseCase,
} from "./board-metadata.use-cases"
import { CreateIssueUseCase } from "./create-issue.use-case"
import { ListProjectIssuesUseCase } from "./list-project-issues.use-case"
import {
  CreateProjectSprintUseCase,
  SetActiveProjectSprintUseCase,
} from "./sprint-settings.use-cases"
import { UpdateIssueStatusUseCase } from "./update-issue-status.use-case"

function createMockGateway(): IssueGatewayPort {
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
  }
}

const CREATED_AT = "2026-12-01T10:00:00.000Z" as UtcIsoString

describe("issues application use cases", () => {
  it("lists project issues via gateway", async () => {
    const gateway = createMockGateway()
    vi.mocked(gateway.listProjectIssues).mockResolvedValue(ok([]))

    const useCase = new ListProjectIssuesUseCase(gateway)
    const result = await useCase.execute({
      projectId: 11,
      sortOptions: [{ sortBy: "title", sortOrder: "asc" }],
      filterOptions: [],
    })

    expect(result.ok).toBe(true)
    expect(gateway.listProjectIssues).toHaveBeenCalledWith({
      projectId: 11,
      sortOptions: [{ sortBy: "title", sortOrder: "asc" }],
      filterOptions: [],
    })
  })

  it("updates issue status via gateway and propagates errors", async () => {
    const gateway = createMockGateway()
    vi.mocked(gateway.updateIssueStatus).mockResolvedValue(
      err(createForbiddenIssueError("Denied"))
    )

    const useCase = new UpdateIssueStatusUseCase(gateway)
    const result = await useCase.execute({ issueId: 5, statusId: 2 })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("forbidden")
    }
  })

  it("trims status and type names when creating or updating", async () => {
    const gateway = createMockGateway()
    vi.mocked(gateway.createIssueStatus).mockResolvedValue(
      ok({ id: 4, iri: "/core-api/issue_statuses/4", value: "Review" })
    )
    vi.mocked(gateway.updateIssueStatusLabel).mockResolvedValue(
      ok({ id: 4, iri: "/core-api/issue_statuses/4", value: "QA" })
    )
    vi.mocked(gateway.deleteIssueStatus).mockResolvedValue(ok(undefined))
    vi.mocked(gateway.createIssueType).mockResolvedValue(
      ok({ id: 7, iri: "/core-api/issue_types/7", value: "Spike" })
    )

    await new CreateIssueStatusUseCase(gateway).execute({
      projectId: 11,
      value: "  Review  ",
    })
    expect(gateway.createIssueStatus).toHaveBeenCalledWith({
      projectId: 11,
      value: "Review",
    })

    await new UpdateIssueStatusLabelUseCase(gateway).execute({
      statusId: 4,
      value: " QA ",
    })
    expect(gateway.updateIssueStatusLabel).toHaveBeenCalledWith({
      statusId: 4,
      value: "QA",
    })

    await new DeleteIssueStatusUseCase(gateway).execute(4)
    expect(gateway.deleteIssueStatus).toHaveBeenCalledWith(4)

    await new CreateIssueTypeUseCase(gateway).execute({
      projectId: 11,
      value: "  Spike ",
    })
    expect(gateway.createIssueType).toHaveBeenCalledWith({
      projectId: 11,
      value: "Spike",
    })
  })

  it("completes active non-archived sprints before starting the selected sprint", async () => {
    const gateway = createMockGateway()
    vi.mocked(gateway.updateSprintStatus).mockResolvedValue(
      ok({
        id: 2,
        iri: "/core-api/sprints/2",
        name: "Sprint 2",
        goal: null,
        status: "started",
        isArchived: false,
        startDate: CREATED_AT,
        endDate: CREATED_AT,
      })
    )

    const useCase = new SetActiveProjectSprintUseCase(gateway)
    const result = await useCase.execute({
      targetSprintId: 2,
      existingSprints: [
        {
          id: 1,
          iri: "/core-api/sprints/1",
          name: "Sprint 1",
          goal: null,
          status: "started",
          isArchived: false,
          startDate: CREATED_AT,
          endDate: CREATED_AT,
        },
        {
          id: 2,
          iri: "/core-api/sprints/2",
          name: "Sprint 2",
          goal: null,
          status: "created",
          isArchived: false,
          startDate: CREATED_AT,
          endDate: CREATED_AT,
        },
        {
          id: 3,
          iri: "/core-api/sprints/3",
          name: "Old Archived",
          goal: null,
          status: "started",
          isArchived: true,
          startDate: CREATED_AT,
          endDate: CREATED_AT,
        },
      ],
    })

    expect(result.ok).toBe(true)
    expect(gateway.updateSprintStatus).toHaveBeenNthCalledWith(1, {
      sprintId: 1,
      status: "completed",
    })
    expect(gateway.updateSprintStatus).toHaveBeenNthCalledWith(2, {
      sprintId: 2,
      status: "started",
    })
  })

  it("trims name and optional goal when creating a project sprint", async () => {
    const gateway = createMockGateway()
    vi.mocked(gateway.createProjectSprint).mockResolvedValue(
      ok({
        id: 9,
        iri: "/core-api/sprints/9",
        name: "Sprint 9",
        goal: "Ship it",
        status: "created",
        isArchived: false,
        startDate: CREATED_AT,
        endDate: CREATED_AT,
      })
    )

    const useCase = new CreateProjectSprintUseCase(gateway)
    await useCase.execute({
      projectId: 11,
      name: "  Sprint 9  ",
      goal: "  Ship it  ",
      startDate: CREATED_AT,
      endDate: CREATED_AT,
    })

    expect(gateway.createProjectSprint).toHaveBeenCalledWith({
      projectId: 11,
      name: "Sprint 9",
      goal: "Ship it",
      startDate: CREATED_AT,
      endDate: CREATED_AT,
    })
  })

  it("normalizes title, optional fields, and deduplicates related issues when creating an issue", async () => {
    const gateway = createMockGateway()
    vi.mocked(gateway.createIssue).mockResolvedValue(
      ok({
        id: 201,
        iri: "/core-api/issues/201",
        key: "WEB-201",
        title: "Create issue",
        description: "Details",
        statusIri: "/core-api/issue_statuses/1",
        statusId: 1,
        typeIri: "/core-api/issue_types/2",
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
      })
    )

    const useCase = new CreateIssueUseCase(gateway)
    const result = await useCase.execute({
      projectId: 11,
      title: "  Create issue  ",
      description: "  Details  ",
      priority: "high",
      statusId: 1,
      typeId: 2,
      parentIssueIri: "  /core-api/issues/10  ",
      relatedIssueIris: [
        "/core-api/issues/11",
        " ",
        "/core-api/issues/11",
        "/core-api/issues/12",
      ],
    })

    expect(result.ok).toBe(true)
    expect(gateway.createIssue).toHaveBeenCalledWith({
      projectId: 11,
      title: "Create issue",
      description: "Details",
      priority: "high",
      statusId: 1,
      typeId: 2,
      parentIssueIri: "/core-api/issues/10",
      relatedIssueIris: ["/core-api/issues/11", "/core-api/issues/12"],
    })
  })

  it("omits blank optional fields when creating an issue and propagates gateway errors", async () => {
    const gateway = createMockGateway()
    vi.mocked(gateway.createIssue).mockResolvedValue(
      err(createForbiddenIssueError("Denied"))
    )

    const useCase = new CreateIssueUseCase(gateway)
    const result = await useCase.execute({
      projectId: 11,
      title: "  Minimal issue  ",
      description: "   ",
      priority: "medium",
      statusId: 1,
      typeId: 2,
      parentIssueIri: "  ",
      relatedIssueIris: [],
    })

    expect(gateway.createIssue).toHaveBeenCalledWith({
      projectId: 11,
      title: "Minimal issue",
      priority: "medium",
      statusId: 1,
      typeId: 2,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("forbidden")
    }
  })
})
