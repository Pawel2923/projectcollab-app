import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { ok } from "@/shared/result"
import type { IssueComment } from "../../domain/models/issue"
import type { IssueGatewayPort } from "../../domain/ports/issue-gateway.port"
import {
  ArchiveIssueCommentUseCase,
  CreateIssueCommentUseCase,
  UpdateIssueCommentUseCase,
} from "./issue-comments.use-cases"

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

const sampleComment: IssueComment = {
  id: 5,
  iri: "/core-api/comments/5",
  content: "Hello",
  createdAt: "2026-01-01T10:00:00Z" as UtcIsoString,
  updatedAt: null,
  isArchived: false,
  commenter: null,
}

describe("issue-comments use cases", () => {
  it("rejects creating blank comments", async () => {
    const gateway = createMockGateway()
    const useCase = new CreateIssueCommentUseCase(gateway)

    const result = await useCase.execute({ issueId: 1, content: "   " })

    expect(result.ok).toBe(false)
    expect(gateway.createIssueComment).not.toHaveBeenCalled()
  })

  it("trims content when creating a comment", async () => {
    const createIssueComment = vi.fn().mockResolvedValue(ok(sampleComment))
    const gateway = createMockGateway({ createIssueComment })
    const useCase = new CreateIssueCommentUseCase(gateway)

    const result = await useCase.execute({ issueId: 1, content: "  Hello  " })

    expect(result.ok).toBe(true)
    expect(createIssueComment).toHaveBeenCalledWith({
      issueId: 1,
      content: "Hello",
    })
  })

  it("rejects updating a comment to blank content", async () => {
    const gateway = createMockGateway()
    const useCase = new UpdateIssueCommentUseCase(gateway)

    const result = await useCase.execute({ commentId: 5, content: " " })

    expect(result.ok).toBe(false)
    expect(gateway.updateIssueComment).not.toHaveBeenCalled()
  })

  it("delegates comment archiving to gateway", async () => {
    const archiveIssueComment = vi.fn().mockResolvedValue(ok(undefined))
    const gateway = createMockGateway({ archiveIssueComment })
    const useCase = new ArchiveIssueCommentUseCase(gateway)

    const result = await useCase.execute(5)

    expect(result.ok).toBe(true)
    expect(archiveIssueComment).toHaveBeenCalledWith(5)
  })
})
