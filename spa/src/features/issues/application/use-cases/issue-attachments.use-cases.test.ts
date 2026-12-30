import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { ok } from "@/shared/result"
import type { IssueAttachment } from "../../domain/models/issue"
import type { IssueGatewayPort } from "../../domain/ports/issue-gateway.port"
import { MAX_ATTACHMENT_SIZE_BYTES } from "../../domain/services/issue-attachments"
import {
  DeleteIssueAttachmentUseCase,
  DownloadIssueAttachmentUseCase,
  UploadIssueAttachmentUseCase,
} from "./issue-attachments.use-cases"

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

const sampleAttachment: IssueAttachment = {
  id: 12,
  iri: "/core-api/attachments/12",
  type: "application/pdf",
  path: "uuid-123",
  filename: "design-spec.pdf",
  pendingScan: true,
  uploadedAt: "2026-12-08T10:00:00Z" as UtcIsoString,
}

describe("issue attachment use cases", () => {
  describe("UploadIssueAttachmentUseCase", () => {
    it("rejects files exceeding 20 MB without calling gateway", async () => {
      const gateway = createMockGateway()
      const useCase = new UploadIssueAttachmentUseCase(gateway)
      const oversizedFile = new File(["a"], "big.bin")
      Object.defineProperty(oversizedFile, "size", {
        value: MAX_ATTACHMENT_SIZE_BYTES + 1,
      })

      const result = await useCase.execute({
        issueId: 42,
        issueIri: "/core-api/issues/42",
        file: oversizedFile,
      })

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("validation")
      }
      expect(gateway.uploadIssueAttachment).not.toHaveBeenCalled()
    })

    it("forwards valid file upload to gateway", async () => {
      const uploadIssueAttachment = vi
        .fn()
        .mockResolvedValue(ok(sampleAttachment))
      const gateway = createMockGateway({ uploadIssueAttachment })
      const useCase = new UploadIssueAttachmentUseCase(gateway)
      const file = new File(["hello"], "notes.txt", { type: "text/plain" })

      const result = await useCase.execute({
        issueId: 42,
        issueIri: "/core-api/issues/42",
        file,
      })

      expect(result.ok).toBe(true)
      expect(uploadIssueAttachment).toHaveBeenCalledWith({
        issueId: 42,
        issueIri: "/core-api/issues/42",
        file,
      })
    })
  })

  describe("DownloadIssueAttachmentUseCase", () => {
    it("rejects non-positive attachmentId without calling gateway", async () => {
      const gateway = createMockGateway()
      const useCase = new DownloadIssueAttachmentUseCase(gateway)

      const result = await useCase.execute(0)

      expect(result.ok).toBe(false)
      expect(gateway.downloadIssueAttachment).not.toHaveBeenCalled()
    })

    it("delegates valid attachment download to gateway", async () => {
      const blob = new Blob(["secret"], { type: "text/plain" })
      const downloadIssueAttachment = vi.fn().mockResolvedValue(ok(blob))
      const gateway = createMockGateway({ downloadIssueAttachment })
      const useCase = new DownloadIssueAttachmentUseCase(gateway)

      const result = await useCase.execute(12)

      expect(result.ok).toBe(true)
      expect(downloadIssueAttachment).toHaveBeenCalledWith(12)
    })
  })

  describe("DeleteIssueAttachmentUseCase", () => {
    it("rejects non-positive attachmentId without calling gateway", async () => {
      const gateway = createMockGateway()
      const useCase = new DeleteIssueAttachmentUseCase(gateway)

      const result = await useCase.execute(-1)

      expect(result.ok).toBe(false)
      expect(gateway.deleteIssueAttachment).not.toHaveBeenCalled()
    })

    it("delegates valid attachment deletion to gateway", async () => {
      const deleteIssueAttachment = vi.fn().mockResolvedValue(ok(undefined))
      const gateway = createMockGateway({ deleteIssueAttachment })
      const useCase = new DeleteIssueAttachmentUseCase(gateway)

      const result = await useCase.execute(12)

      expect(result.ok).toBe(true)
      expect(deleteIssueAttachment).toHaveBeenCalledWith(12)
    })
  })
})
