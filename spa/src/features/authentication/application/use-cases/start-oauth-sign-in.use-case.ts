import type { OAuthSignInParams } from "../../domain/models/oauth"
import type { AuthGatewayPort } from "../../domain/ports/auth-gateway.port"
import {
  DEFAULT_POST_LOGIN_REDIRECT,
  getPostLoginRedirect,
} from "../../domain/services/auth-navigation"
import { authGateway as defaultAuthGateway } from "../../infrastructure/adapters/http-auth-gateway"

export class StartOAuthSignInUseCase {
  private readonly authGateway: AuthGatewayPort

  constructor(authGateway: AuthGatewayPort = defaultAuthGateway) {
    this.authGateway = authGateway
  }

  public execute(params: OAuthSignInParams): void {
    const sanitizedRedirect = getPostLoginRedirect(params.redirectUrl)
    const redirectUrl =
      params.redirectUrl && sanitizedRedirect !== DEFAULT_POST_LOGIN_REDIRECT
        ? sanitizedRedirect
        : undefined

    this.authGateway.startOAuthSignIn({
      provider: params.provider,
      origin: params.origin ?? "signin",
      redirectUrl,
    })
  }
}

export const startOAuthSignInUseCase = new StartOAuthSignInUseCase()
