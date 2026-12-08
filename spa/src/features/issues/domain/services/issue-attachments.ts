import { err, ok, type Result } from "@/shared/result"
import {
  createIssueValidationError,
  type IssueError,
} from "../errors/issue-error"

export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024

export interface AttachmentFileDescriptor {
  readonly name: string
  readonly size: number
}

export function validateAttachmentFile(
  file: AttachmentFileDescriptor
): Result<void, IssueError> {
  if (file.name.trim().length === 0) {
    return err(
      createIssueValidationError(
        [
          {
            propertyPath: "file",
            message: "Attachment file name is required.",
            code: "FILE_NAME_REQUIRED",
          },
        ],
        "Attachment file name is required."
      )
    )
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return err(
      createIssueValidationError(
        [
          {
            propertyPath: "file",
            message: "Attachment file cannot be empty.",
            code: "FILE_EMPTY",
          },
        ],
        "Attachment file cannot be empty."
      )
    )
  }

  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    return err(
      createIssueValidationError(
        [
          {
            propertyPath: "file",
            message: "Attachment file exceeds the maximum size of 10 MB.",
            code: "FILE_TOO_LARGE",
          },
        ],
        "Attachment file exceeds the maximum size of 10 MB."
      )
    )
  }

  return ok(undefined)
}

export function extractAttachmentFilename(path: string): string {
  const normalized = path.trim()
  if (normalized.length === 0) {
    return "attachment"
  }

  const segments = normalized.split("/").filter((segment) => segment.length > 0)
  return segments[segments.length - 1] ?? "attachment"
}
