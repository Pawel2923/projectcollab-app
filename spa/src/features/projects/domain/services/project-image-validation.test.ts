import { describe, expect, it } from "vitest"
import {
  MAX_PROJECT_IMAGE_BYTES,
  validateProjectImageFile,
} from "./project-image-validation"

function createFile(type: string, size: number, name = "logo.png"): File {
  return new File([new Uint8Array(size)], name, { type })
}

describe("validateProjectImageFile", () => {
  it("accepts PNG, JPEG, and WebP files up to 2 MB", () => {
    for (const [type, name] of [
      ["image/png", "logo.png"],
      ["image/jpeg", "logo.jpg"],
      ["image/webp", "logo.webp"],
    ] as const) {
      const file = createFile(type, 1024, name)
      const result = validateProjectImageFile(file)
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value).toBe(file)
      }
    }

    const exactLimit = createFile("image/png", MAX_PROJECT_IMAGE_BYTES)
    expect(validateProjectImageFile(exactLimit).ok).toBe(true)
  })

  it("rejects empty files and unsupported mime types", () => {
    const empty = createFile("image/png", 0)
    const emptyResult = validateProjectImageFile(empty)
    expect(emptyResult.ok).toBe(false)
    if (!emptyResult.ok) {
      expect(emptyResult.error.kind).toBe("invalid_image_type")
    }

    const gif = createFile("image/gif", 512, "anim.gif")
    const gifResult = validateProjectImageFile(gif)
    expect(gifResult.ok).toBe(false)
    if (!gifResult.ok) {
      expect(gifResult.error.kind).toBe("invalid_image_type")
    }
  })

  it("rejects files exceeding 2 MB", () => {
    const tooLarge = createFile("image/webp", MAX_PROJECT_IMAGE_BYTES + 1)
    const result = validateProjectImageFile(tooLarge)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("image_too_large")
    }
  })
})
