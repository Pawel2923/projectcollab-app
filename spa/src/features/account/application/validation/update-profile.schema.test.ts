import { beforeEach, describe, expect, it } from "vitest"
import { setAppLocale } from "@/shared/i18n"
import { createUpdateProfileSchema } from "./update-profile.schema"

describe("createUpdateProfileSchema", () => {
  beforeEach(async () => {
    await setAppLocale("en")
  })

  it("allows updating username without currentPassword when email is unchanged", () => {
    const schema = createUpdateProfileSchema({
      currentEmail: "alice@example.com",
      hasPassword: true,
    })

    const result = schema.safeParse({
      username: "Alice Renamed",
      email: "ALICE@example.com",
    })

    expect(result.success).toBe(true)
  })

  it("requires currentPassword when email changes for a password-enabled account", () => {
    const schema = createUpdateProfileSchema({
      currentEmail: "alice@example.com",
      hasPassword: true,
    })

    const missingPassword = schema.safeParse({
      username: "Alice",
      email: "new@example.com",
    })
    expect(missingPassword.success).toBe(false)
    if (!missingPassword.success) {
      expect(missingPassword.error.issues[0]?.path).toEqual(["currentPassword"])
    }

    const withPassword = schema.safeParse({
      username: "Alice",
      email: "new@example.com",
      currentPassword: "MySecretPassword!1",
    })
    expect(withPassword.success).toBe(true)
  })

  it("allows changing email without currentPassword for an OAuth-only account", () => {
    const schema = createUpdateProfileSchema({
      currentEmail: "oauth@example.com",
      hasPassword: false,
    })

    const result = schema.safeParse({
      username: "OAuth User",
      email: "new-oauth@example.com",
    })

    expect(result.success).toBe(true)
  })
})
