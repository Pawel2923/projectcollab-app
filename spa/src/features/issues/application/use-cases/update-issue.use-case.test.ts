import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { ok } from "@/shared/result"
import type { IssueDetail } from "../../domain/models/issue"
import type { IssueGatewayPort } from "../../domain/ports/issue-gateway.port"
import { UpdateIssueUseCase } from "./update-issue.use-case"

function createMockGateway(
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

const sampleIssue: IssueDetail = {
  id: 1,
  iri: "/core-api/issues/1",
  projectId: 10,
  key: "PRJ-1",
  title: "Updated title",
  description: "Details",
  statusIri: "/core-api/issue_statuses/1",
  statusId: 1,
  typeIri: "/core-api/issue_types/1",
  resolutionIri: null,
  priority: "medium",
  estimatedMinutes: 60,
  loggedMinutes: 30,
  startDate: null,
  endDate: null,
  createdAt: "2026-01-01T10:00:00Z" as UtcIsoString,
  updatedAt: "2026-01-02T10:00:00Z" as UtcIsoString,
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
}

describe("UpdateIssueUseCase", () => {
  it("rejects blank title without calling gateway", async () => {
    const gateway = createMockGateway()
    const useCase = new UpdateIssueUseCase(gateway)

    const result = await useCase.execute({ issueId: 1, title: "   " })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("validation")
    }
    expect(gateway.updateIssue).not.toHaveBeenCalled()
  })

  it("rejects endDate earlier than startDate without calling gateway", async () => {
    const gateway = createMockGateway()
    const useCase = new UpdateIssueUseCase(gateway)

    const result = await useCase.execute({
      issueId: 1,
      startDate: "2026-05-10T10:00:00Z" as UtcIsoString,
      endDate: "2026-05-09T10:00:00Z" as UtcIsoString,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("validation")
    }
    expect(gateway.updateIssue).not.toHaveBeenCalled()
  })

  it("trims title and forwards valid partial update to gateway", async () => {
    const updateIssue = vi.fn().mockResolvedValue(ok(sampleIssue))
    const gateway = createMockGateway({ updateIssue })
    const useCase = new UpdateIssueUseCase(gateway)

    const result = await useCase.execute({
      issueId: 1,
      title: "  Updated title  ",
      description: "Details",
    })

    expect(result.ok).toBe(true)
    expect(updateIssue).toHaveBeenCalledWith({
      issueId: 1,
      title: "Updated title",
      description: "Details",
    })
  })

  it("rejects linking an issue as its own parent without calling gateway", async () => {
    const gateway = createMockGateway()
    const useCase = new UpdateIssueUseCase(gateway)

    const result = await useCase.execute({
      issueId: 1,
      parentIssueIri: "/core-api/issues/1",
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("validation")
    }
    expect(gateway.updateIssue).not.toHaveBeenCalled()
  })

  it("rejects linking an issue as related to itself without calling gateway", async () => {
    const gateway = createMockGateway()
    const useCase = new UpdateIssueUseCase(gateway)

    const result = await useCase.execute({
      issueId: 1,
      relatedIssueIris: ["/core-api/issues/2", "/core-api/issues/1"],
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("validation")
    }
    expect(gateway.updateIssue).not.toHaveBeenCalled()
  })

  it("forwards nullable parentIssueIri and relatedIssueIris to gateway", async () => {
    const updateIssue = vi.fn().mockResolvedValue(ok(sampleIssue))
    const gateway = createMockGateway({ updateIssue })
    const useCase = new UpdateIssueUseCase(gateway)

    const result = await useCase.execute({
      issueId: 1,
      parentIssueIri: null,
      relatedIssueIris: ["/core-api/issues/2", "/core-api/issues/3"],
    })

    expect(result.ok).toBe(true)
    expect(updateIssue).toHaveBeenCalledWith({
      issueId: 1,
      parentIssueIri: null,
      relatedIssueIris: ["/core-api/issues/2", "/core-api/issues/3"],
    })
  })
})
