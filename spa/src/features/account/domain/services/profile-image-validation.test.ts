import { describe, expect, it } from "vitest"
import {
  MAX_PROFILE_IMAGE_BYTES,
  validateProfileImageFile,
} from "./profile-image-validation"

describe("validateProfileImageFile", () => {
  it("accepts non-empty PNG, JPEG, and WebP files up to 2 MB", () => {
    for (const type of ["image/png", "image/jpeg", "image/webp"] as const) {
      const file = new File(["image-bytes"], "avatar.img", { type })
      expect(validateProfileImageFile(file)).toEqual({
        ok: true,
        value: file,
      })
    }
  })

  it("rejects empty files", () => {
    const file = new File([], "empty.png", { type: "image/png" })
    const result = validateProfileImageFile(file)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("invalid_image_type")
    }
  })

  it("rejects unsupported MIME types such as GIF and SVG", () => {
    for (const type of ["image/gif", "image/svg+xml", "text/plain"]) {
      const file = new File(["content"], "bad.file", { type })
      const result = validateProfileImageFile(file)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("invalid_image_type")
      }
    }
  })

  it("rejects files exceeding 2 MB", () => {
    const oversized = new Uint8Array(MAX_PROFILE_IMAGE_BYTES + 1)
    const file = new File([oversized], "big.png", { type: "image/png" })
    const result = validateProfileImageFile(file)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("image_too_large")
    }
  })
})
