import { err, type Result } from "@/shared/result"
import {
  createPasswordResetError,
  type AuthValidationError,
  type PasswordResetError,
} from "../../domain/errors/auth-error"
import type { PasswordResetCredentials } from "../../domain/models/password-reset"
import type { AuthGatewayPort } from "../../domain/ports/auth-gateway.port"
import { authGateway as defaultAuthGateway } from "../../infrastructure/adapters/http-auth-gateway"

export class ResetPasswordUseCase {
  private readonly gateway: AuthGatewayPort

  constructor(gateway: AuthGatewayPort = defaultAuthGateway) {
    this.gateway = gateway
  }

  public async execute(
    credentials: PasswordResetCredentials
  ): Promise<Result<void, PasswordResetError | AuthValidationError>> {
    if (!credentials.token.trim()) {
      return err(createPasswordResetError("invalid_reset_link"))
    }

    return this.gateway.resetPassword(credentials)
  }
}

export const resetPasswordUseCase = new ResetPasswordUseCase()
