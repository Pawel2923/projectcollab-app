import { err, ok, type Result } from "@/shared/result"
import {
  createInvalidProjectImageTypeError,
  createProjectImageTooLargeError,
  type InvalidProjectImageTypeError,
  type ProjectImageTooLargeError,
} from "../errors/project-error"

export const MAX_PROJECT_IMAGE_BYTES = 2 * 1024 * 1024

export const ALLOWED_PROJECT_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const

export type AllowedProjectImageType =
  (typeof ALLOWED_PROJECT_IMAGE_TYPES)[number]

const ALLOWED_TYPES_SET: ReadonlySet<string> = new Set(
  ALLOWED_PROJECT_IMAGE_TYPES
)

export function validateProjectImageFile(
  file: File
): Result<File, InvalidProjectImageTypeError | ProjectImageTooLargeError> {
  if (file.size <= 0 || !ALLOWED_TYPES_SET.has(file.type)) {
    return err(createInvalidProjectImageTypeError())
  }

  if (file.size > MAX_PROJECT_IMAGE_BYTES) {
    return err(createProjectImageTooLargeError())
  }

  return ok(file)
}
