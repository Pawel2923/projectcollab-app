import { describe, expect, it } from "vitest"
import {
  classifyAttachmentFile,
  extractAttachmentFilename,
  MAX_ATTACHMENT_SIZE_BYTES,
  validateAttachmentFile,
} from "./issue-attachments"

describe("issue-attachments domain service", () => {
  describe("validateAttachmentFile", () => {
    it("defines a 20 MB maximum attachment size limit", () => {
      expect(MAX_ATTACHMENT_SIZE_BYTES).toBe(20 * 1024 * 1024)
    })

    it("accepts a non-empty file within the 20 MB limit", () => {
      const result = validateAttachmentFile({
        name: "image.dockerbuild",
        size: 15 * 1024 * 1024,
      })

      expect(result.ok).toBe(true)
    })

    it("accepts a file at the exact 20 MB limit", () => {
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

    it("rejects a file exceeding 20 MB with FILE_TOO_LARGE code", () => {
      const result = validateAttachmentFile({
        name: "huge.zip",
        size: MAX_ATTACHMENT_SIZE_BYTES + 1,
      })

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("validation")
        if (result.error.kind === "validation") {
          expect(result.error.violations[0]?.code).toBe("FILE_TOO_LARGE")
          expect(result.error.message).toContain("20 MB")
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

  describe("classifyAttachmentFile", () => {
    it.each([
      ["photo.png", "image/png", "image"],
      ["screenshot (2).PNG", "image/png", "image"],
      ["vector-logo.ai", "application/pdf", "image"],
      ["icon.svg", "image/svg+xml", "image"],
      ["demo.mp4", "video/mp4", "video"],
      ["recording.mp3", "audio/mpeg", "audio"],
      ["bundle.zip", "application/zip", "archive"],
      ["release.dockerbuild", "application/octet-stream", "archive"],
      ["backup.tar.gz", "application/gzip", "archive"],
      ["metrics.csv", "text/csv", "spreadsheet"],
      ["budget.xlsx", "application/octet-stream", "spreadsheet"],
      ["settings.json", "application/json", "json"],
      ["tsconfig.jsonc", "text/plain", "json"],
      ["app.tsx", "text/plain", "code"],
      ["compose.yaml", "text/plain", "code"],
      ["Makefile", "text/plain", "code"],
      ["Makefile (2)", "text/plain", "code"],
      ["Dockerfile", "application/octet-stream", "code"],
      [".env", "text/plain", "code"],
      [".env.local", "text/plain", "code"],
      [".env.local (2)", "text/plain", "code"],
      ["deploy.sh", "text/plain", "terminal"],
      ["schema.sql", "text/plain", "database"],
      ["spec.pdf", "application/pdf", "document"],
      ["README (2).md", "text/plain", "document"],
      ["server.log", "text/plain", "document"],
      ["proposal.docx", "application/octet-stream", "document"],
      ["slides.pptx", "application/octet-stream", "document"],
    ] as const)(
      "classifies %s (%s) by filename as %s",
      (filename, mimeType, expected) => {
        expect(classifyAttachmentFile({ filename, mimeType })).toBe(expected)
      }
    )

    it.each([
      ["upload", "image/webp", "image"],
      ["clip", "video/webm", "video"],
      ["voice-note", "audio/ogg", "audio"],
      ["payload", "application/ld+json", "json"],
      ["export", "text/csv; charset=utf-8", "spreadsheet"],
      ["archive-blob", "application/x-tar", "archive"],
      ["script-blob", "text/x-shellscript", "terminal"],
      ["db-dump", "application/sql", "database"],
      ["snippet", "text/html; charset=utf-8", "code"],
      ["notes", "text/plain; charset=utf-8", "document"],
      ["document", "application/pdf", "document"],
    ] as const)(
      "falls back to MIME type when extensionless file %s has type %s",
      (filename, mimeType, expected) => {
        expect(classifyAttachmentFile({ filename, mimeType })).toBe(expected)
      }
    )

    it("falls back to generic for unrecognized extensions and opaque MIME types", () => {
      expect(
        classifyAttachmentFile({
          filename: "firmware.bin",
          mimeType: "application/octet-stream",
        })
      ).toBe("generic")
      expect(
        classifyAttachmentFile({
          filename: "unknown-file",
          mimeType: null,
        })
      ).toBe("generic")
    })
  })
})
