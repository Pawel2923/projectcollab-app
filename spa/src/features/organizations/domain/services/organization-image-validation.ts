import { err, ok, type Result } from "@/shared/result"
import {
  createImageTooLargeError,
  createInvalidImageTypeError,
  type ImageTooLargeError,
  type InvalidImageTypeError,
} from "../errors/organization-error"

export const MAX_ORGANIZATION_IMAGE_BYTES = 2 * 1024 * 1024

export const ALLOWED_ORGANIZATION_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const

export type AllowedOrganizationImageType =
  (typeof ALLOWED_ORGANIZATION_IMAGE_TYPES)[number]

const ALLOWED_TYPES_SET: ReadonlySet<string> = new Set(
  ALLOWED_ORGANIZATION_IMAGE_TYPES
)

export function validateOrganizationImageFile(
  file: File
): Result<File, InvalidImageTypeError | ImageTooLargeError> {
  if (file.size <= 0 || !ALLOWED_TYPES_SET.has(file.type)) {
    return err(createInvalidImageTypeError())
  }

  if (file.size > MAX_ORGANIZATION_IMAGE_BYTES) {
    return err(createImageTooLargeError())
  }

  return ok(file)
}
