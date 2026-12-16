import { err, ok, type Result } from "@/shared/result"
import {
  createEmailRequiredError,
  type AuthValidationError,
  type EmailRequiredError,
} from "../../domain/errors/auth-error"
import type { AuthGatewayPort } from "../../domain/ports/auth-gateway.port"
import { authGateway as defaultAuthGateway } from "../../infrastructure/adapters/http-auth-gateway"

export type RequestPasswordResetError = EmailRequiredError | AuthValidationError

export class RequestPasswordResetUseCase {
  private readonly gateway: AuthGatewayPort

  constructor(gateway: AuthGatewayPort = defaultAuthGateway) {
    this.gateway = gateway
  }

  public async execute(
    email: string
  ): Promise<Result<void, RequestPasswordResetError>> {
    const trimmed = email.trim()
    if (!trimmed) {
      return err(createEmailRequiredError())
    }

    const result = await this.gateway.requestPasswordReset(trimmed)
    if (result.ok) {
      return result
    }

    if (result.error.kind === "too_many_requests") {
      // Avoid revealing whether a matching account was throttled.
      return ok()
    }

    return err(result.error)
  }
}

export const requestPasswordResetUseCase = new RequestPasswordResetUseCase()
