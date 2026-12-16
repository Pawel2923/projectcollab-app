import { beforeEach, describe, expect, it, vi } from "vitest"
import { err, ok } from "@/shared/result"
import type { AuthGatewayPort } from "../../domain/ports/auth-gateway.port"
import {
  createEmailRequiredError,
  createPasswordResetError,
  createTooManyRequestsError,
} from "../../domain/errors/auth-error"
import { RequestPasswordResetUseCase } from "./request-password-reset.use-case"
import { ResetPasswordUseCase } from "./reset-password.use-case"
import { ValidatePasswordResetTokenUseCase } from "./validate-password-reset-token.use-case"

describe("password reset use cases", () => {
  let gateway: {
    requestPasswordReset: ReturnType<typeof vi.fn>
    validatePasswordResetToken: ReturnType<typeof vi.fn>
    resetPassword: ReturnType<typeof vi.fn>
  }

  beforeEach(() => {
    gateway = {
      requestPasswordReset: vi.fn().mockResolvedValue(ok()),
      validatePasswordResetToken: vi.fn().mockResolvedValue(ok()),
      resetPassword: vi.fn().mockResolvedValue(ok()),
    }
  })

  it("trims the email before requesting a reset link", async () => {
    const useCase = new RequestPasswordResetUseCase(
      gateway as unknown as AuthGatewayPort
    )

    await expect(useCase.execute("  person@example.com  ")).resolves.toEqual(
      ok()
    )
    expect(gateway.requestPasswordReset).toHaveBeenCalledWith(
      "person@example.com"
    )
  })

  it("rejects a blank email without contacting the gateway", async () => {
    const useCase = new RequestPasswordResetUseCase(
      gateway as unknown as AuthGatewayPort
    )

    await expect(useCase.execute("   ")).resolves.toEqual(
      err(createEmailRequiredError())
    )
    expect(gateway.requestPasswordReset).not.toHaveBeenCalled()
  })

  it("returns the same confirmation outcome when a reset request is rate-limited", async () => {
    gateway.requestPasswordReset.mockResolvedValueOnce(
      err(createTooManyRequestsError())
    )
    const useCase = new RequestPasswordResetUseCase(
      gateway as unknown as AuthGatewayPort
    )

    await expect(useCase.execute("person@example.com")).resolves.toEqual(ok())
  })

  it("rejects a missing reset token before validating it", async () => {
    const useCase = new ValidatePasswordResetTokenUseCase(
      gateway as unknown as AuthGatewayPort
    )

    await expect(useCase.execute("  ")).resolves.toEqual(
      err(createPasswordResetError("invalid_reset_link"))
    )
    expect(gateway.validatePasswordResetToken).not.toHaveBeenCalled()
  })

  it("passes the token and new password to the gateway", async () => {
    const useCase = new ResetPasswordUseCase(
      gateway as unknown as AuthGatewayPort
    )

    await expect(
      useCase.execute({ token: "reset-token", password: "new-password" })
    ).resolves.toEqual(ok())
    expect(gateway.resetPassword).toHaveBeenCalledWith({
      token: "reset-token",
      password: "new-password",
    })
  })

  it("rejects a missing token without submitting a new password", async () => {
    const useCase = new ResetPasswordUseCase(
      gateway as unknown as AuthGatewayPort
    )

    await expect(
      useCase.execute({ token: "", password: "new-password" })
    ).resolves.toEqual(err(createPasswordResetError("invalid_reset_link")))
    expect(gateway.resetPassword).not.toHaveBeenCalled()
  })
})
