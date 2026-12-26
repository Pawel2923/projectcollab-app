import { err, ok, type Result } from "@/shared/result"
import {
  createInvalidProfileImageTypeError,
  createProfileImageTooLargeError,
  type InvalidProfileImageTypeError,
  type ProfileImageTooLargeError,
} from "../errors/profile-image-error"

export const MAX_PROFILE_IMAGE_BYTES = 2 * 1024 * 1024

export const ALLOWED_PROFILE_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const

export type AllowedProfileImageType =
  (typeof ALLOWED_PROFILE_IMAGE_TYPES)[number]

const ALLOWED_TYPES_SET: ReadonlySet<string> = new Set(
  ALLOWED_PROFILE_IMAGE_TYPES
)

export function validateProfileImageFile(
  file: File
): Result<File, InvalidProfileImageTypeError | ProfileImageTooLargeError> {
  if (file.size <= 0 || !ALLOWED_TYPES_SET.has(file.type)) {
    return err(createInvalidProfileImageTypeError())
  }

  if (file.size > MAX_PROFILE_IMAGE_BYTES) {
    return err(createProfileImageTooLargeError())
  }

  return ok(file)
}

export function validateProfileImageBlob(
  blob: Blob
): Result<Blob, InvalidProfileImageTypeError | ProfileImageTooLargeError> {
  if (blob.size <= 0) {
    return err(createInvalidProfileImageTypeError())
  }

  if (blob.type && !ALLOWED_TYPES_SET.has(blob.type)) {
    return err(createInvalidProfileImageTypeError())
  }

  if (blob.size > MAX_PROFILE_IMAGE_BYTES) {
    return err(createProfileImageTooLargeError())
  }

  return ok(blob)
}
