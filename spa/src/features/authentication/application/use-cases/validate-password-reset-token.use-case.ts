import { err, type Result } from "@/shared/result"
import {
  createPasswordResetError,
  type PasswordResetError,
} from "../../domain/errors/auth-error"
import type { AuthGatewayPort } from "../../domain/ports/auth-gateway.port"
import { authGateway as defaultAuthGateway } from "../../infrastructure/adapters/http-auth-gateway"

export class ValidatePasswordResetTokenUseCase {
  private readonly gateway: AuthGatewayPort

  constructor(gateway: AuthGatewayPort = defaultAuthGateway) {
    this.gateway = gateway
  }

  public async execute(
    token: string
  ): Promise<Result<void, PasswordResetError>> {
    if (!token.trim()) {
      return err(createPasswordResetError("invalid_reset_link"))
    }

    return this.gateway.validatePasswordResetToken(token)
  }
}

export const validatePasswordResetTokenUseCase =
  new ValidatePasswordResetTokenUseCase()
