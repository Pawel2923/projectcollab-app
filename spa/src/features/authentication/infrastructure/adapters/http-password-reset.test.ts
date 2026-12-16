import { beforeEach, describe, expect, it, vi } from "vitest"
import { createApiError, type apiFetch } from "@/shared/api"
import { err, ok } from "@/shared/result"
import {
  createAuthValidationError,
  createPasswordResetError,
  createTooManyRequestsError,
} from "../../domain/errors/auth-error"
import { HttpAuthGateway } from "./http-auth-gateway"

describe("HttpAuthGateway password reset operations", () => {
  let fetcher: ReturnType<typeof vi.fn>
  let gateway: HttpAuthGateway

  beforeEach(() => {
    fetcher = vi.fn()
    gateway = new HttpAuthGateway({
      apiFetch: fetcher as unknown as typeof apiFetch,
      getLocale: () => "en",
    })
  })

  it("requests a reset email using the current locale and privacy-safe API endpoint", async () => {
    fetcher.mockResolvedValueOnce({ code: "RESET_PASSWORD_EMAIL_SENT" })

    await expect(
      gateway.requestPasswordReset("person@example.com")
    ).resolves.toEqual(ok())
    expect(fetcher).toHaveBeenCalledWith("/core-api/reset-password/send", {
      method: "POST",
      headers: { "Content-Type": "application/ld+json" },
      body: { email: "person@example.com", locale: "en" },
      skipAuthRefresh: true,
      skipAuthRedirect: true,
    })
  })

  it("returns a rate-limit error when requesting another reset email too soon", async () => {
    fetcher.mockRejectedValueOnce(
      createApiError(429, { message: "Too many requests" })
    )

    await expect(
      gateway.requestPasswordReset("person@example.com")
    ).resolves.toEqual(err(createTooManyRequestsError()))
  })

  it("validates an encoded reset token and maps invalid tokens to a domain error", async () => {
    fetcher.mockResolvedValueOnce({ isValid: false })

    await expect(
      gateway.validatePasswordResetToken("token with spaces")
    ).resolves.toEqual(err(createPasswordResetError("invalid_reset_link")))
    expect(fetcher).toHaveBeenCalledWith(
      "/core-api/reset-password/validate?reset_token=token+with+spaces",
      {
        method: "GET",
        skipAuthRefresh: true,
        skipAuthRedirect: true,
      }
    )
  })

  it("submits a new password using the API's plainPassword contract", async () => {
    fetcher.mockResolvedValueOnce(null)

    await expect(
      gateway.resetPassword({ token: "reset-token", password: "new-password" })
    ).resolves.toEqual(ok())
    expect(fetcher).toHaveBeenCalledWith("/core-api/reset-password/reset", {
      method: "POST",
      headers: { "Content-Type": "application/ld+json" },
      body: { token: "reset-token", plainPassword: "new-password" },
      skipAuthRefresh: true,
      skipAuthRedirect: true,
    })
  })

  it("returns password validation violations instead of exposing API details", async () => {
    fetcher.mockRejectedValueOnce(
      createApiError(422, {
        violations: [
          {
            propertyPath: "plainPassword",
            message: "Password is compromised",
            code: "compromised",
          },
        ],
      })
    )

    await expect(
      gateway.resetPassword({ token: "reset-token", password: "password" })
    ).resolves.toEqual(
      err(
        createAuthValidationError([
          {
            propertyPath: "plainPassword",
            message: "Password is compromised",
            code: "compromised",
          },
        ])
      )
    )
  })
})
