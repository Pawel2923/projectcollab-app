import { describe, expect, it } from "vitest"
import {
  ALLOWED_ORGANIZATION_IMAGE_TYPES,
  MAX_ORGANIZATION_IMAGE_BYTES,
  validateOrganizationImageFile,
} from "./organization-image-validation"

describe("validateOrganizationImageFile", () => {
  it("accepts valid PNG, JPEG, and WebP files within 2 MB", () => {
    for (const type of ALLOWED_ORGANIZATION_IMAGE_TYPES) {
      const file = new File([new Uint8Array(1024)], "logo.img", { type })
      expect(validateOrganizationImageFile(file)).toEqual({
        ok: true,
        value: file,
      })
    }
  })

  it("rejects empty files", () => {
    const file = new File([], "empty.png", { type: "image/png" })
    const result = validateOrganizationImageFile(file)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("invalid_image_type")
    }
  })

  it("rejects unsupported MIME types", () => {
    const file = new File([new Uint8Array(128)], "logo.gif", {
      type: "image/gif",
    })
    const result = validateOrganizationImageFile(file)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("invalid_image_type")
    }
  })

  it("rejects files larger than 2 MB", () => {
    const file = new File(
      [new Uint8Array(MAX_ORGANIZATION_IMAGE_BYTES + 1)],
      "huge.png",
      { type: "image/png" }
    )
    const result = validateOrganizationImageFile(file)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("image_too_large")
    }
  })
})
