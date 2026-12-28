import { describe, expect, it } from "vitest"
import { updateOrganizationNameSchema } from "./update-organization-name.schema"

describe("updateOrganizationNameSchema", () => {
  it("accepts a valid trimmed organization name", () => {
    const result = updateOrganizationNameSchema.safeParse({
      name: "  Acme Engineering  ",
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.name).toBe("Acme Engineering")
    }
  })

  it("rejects empty or whitespace-only names", () => {
    expect(updateOrganizationNameSchema.safeParse({ name: "" }).success).toBe(
      false
    )
    expect(
      updateOrganizationNameSchema.safeParse({ name: "   " }).success
    ).toBe(false)
  })

  it("rejects names longer than 255 characters", () => {
    const result = updateOrganizationNameSchema.safeParse({
      name: "a".repeat(256),
    })
    expect(result.success).toBe(false)
  })
})
