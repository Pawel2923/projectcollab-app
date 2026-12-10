import { describe, expect, it } from "vitest"
import {
  requestPasswordResetSchema,
  resetPasswordSchema,
} from "./password-reset.schema"

describe("password reset schemas", () => {
  it("trims and validates the email used to request a reset link", () => {
    expect(
      requestPasswordResetSchema.safeParse({ email: " user@example.com " })
    ).toMatchObject({
      success: true,
      data: { email: "user@example.com" },
    })
    expect(
      requestPasswordResetSchema.safeParse({ email: "not-an-email" }).success
    ).toBe(false)
  })

  it("requires matching non-empty passwords", () => {
    expect(
      resetPasswordSchema.safeParse({
        password: "new-password",
        repeatPassword: "new-password",
      }).success
    ).toBe(true)
    expect(
      resetPasswordSchema.safeParse({
        password: "new-password",
        repeatPassword: "different-password",
      }).success
    ).toBe(false)
    expect(
      resetPasswordSchema.safeParse({
        password: "",
        repeatPassword: "",
      }).success
    ).toBe(false)
  })
})
