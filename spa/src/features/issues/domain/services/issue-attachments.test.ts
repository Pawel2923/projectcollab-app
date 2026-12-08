import { describe, expect, it } from "vitest"
import {
  extractAttachmentFilename,
  MAX_ATTACHMENT_SIZE_BYTES,
  validateAttachmentFile,
} from "./issue-attachments"

describe("issue-attachments domain service", () => {
  describe("validateAttachmentFile", () => {
    it("accepts a non-empty file within the 10 MB limit", () => {
      const result = validateAttachmentFile({
        name: "spec.pdf",
        size: 1024,
      })

      expect(result.ok).toBe(true)
    })

    it("accepts a file at the exact 10 MB limit", () => {
      const result = validateAttachmentFile({
        name: "max-size.bin",
        size: MAX_ATTACHMENT_SIZE_BYTES,
      })

      expect(result.ok).toBe(true)
    })

    it("rejects a file with an empty name", () => {
      const result = validateAttachmentFile({
        name: "   ",
        size: 100,
      })

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("validation")
      }
    })

    it("rejects an empty 0-byte file", () => {
      const result = validateAttachmentFile({
        name: "empty.txt",
        size: 0,
      })

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("validation")
        if (result.error.kind === "validation") {
          expect(result.error.violations[0]?.code).toBe("FILE_EMPTY")
        }
      }
    })

    it("rejects a file exceeding 10 MB with FILE_TOO_LARGE code", () => {
      const result = validateAttachmentFile({
        name: "huge.zip",
        size: MAX_ATTACHMENT_SIZE_BYTES + 1,
      })

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("validation")
        if (result.error.kind === "validation") {
          expect(result.error.violations[0]?.code).toBe("FILE_TOO_LARGE")
        }
      }
    })
  })

  describe("extractAttachmentFilename", () => {
    it("extracts filename from a legacy /media path", () => {
      expect(extractAttachmentFilename("/media/design-spec-123.pdf")).toBe(
        "design-spec-123.pdf"
      )
    })

    it("extracts filename from a plain stored filename", () => {
      expect(extractAttachmentFilename("report-abc.txt")).toBe("report-abc.txt")
    })

    it("falls back to default label when path is empty", () => {
      expect(extractAttachmentFilename("   ")).toBe("attachment")
    })
  })
})
