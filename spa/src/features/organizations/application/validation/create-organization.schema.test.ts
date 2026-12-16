import { describe, expect, it } from "vitest"
import { m } from "@/paraglide/messages"
import { createOrganizationSchema } from "./create-organization.schema"

describe("createOrganizationSchema", () => {
  it("accepts a valid trimmed organization name", () => {
    const result = createOrganizationSchema.safeParse({
      name: "  Engineering Core  ",
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.name).toBe("Engineering Core")
    }
  })

  it("rejects blank or whitespace-only organization names with localized message", () => {
    const emptyResult = createOrganizationSchema.safeParse({ name: "" })
    expect(emptyResult.success).toBe(false)
    if (!emptyResult.success) {
      expect(emptyResult.error.issues[0]?.message).toBe(
        m.organizations_create_name_required()
      )
    }

    const whitespaceResult = createOrganizationSchema.safeParse({ name: "   " })
    expect(whitespaceResult.success).toBe(false)
    if (!whitespaceResult.success) {
      expect(whitespaceResult.error.issues[0]?.message).toBe(
        m.organizations_create_name_required()
      )
    }
  })

  it("rejects names exceeding 255 characters with localized message", () => {
    const result = createOrganizationSchema.safeParse({
      name: "a".repeat(256),
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        m.organizations_create_name_too_long()
      )
    }
  })
})
