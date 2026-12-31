import { err, ok, type Result } from "@/shared/result"
import type { AuthGatewayPort } from "../../domain/ports/auth-gateway.port"
import type {
  LoginCredentials,
  SignUpCredentials,
} from "../../domain/models/credentials"
import type { VerifyEmailParams } from "../../domain/models/email-verification"
import type { OAuthSignInParams } from "../../domain/models/oauth"
import type { PasswordResetCredentials } from "../../domain/models/password-reset"
import type { User } from "../../domain/models/user"
import {
  createAuthValidationError,
  createInvalidCredentialsError,
  createPasswordResetError,
  createTooManyRequestsError,
  createUserAlreadyExistsError,
  type AuthValidationError,
  type EmailVerificationError,
  type InvalidCredentialsError,
  type PasswordResetError,
  type TooManyRequestsError,
  type UserAlreadyExistsError,
} from "../../domain/errors/auth-error"
import {
  SYMFONY_VIOLATION_CODES,
  apiClient as defaultApiClient,
  apiFetch as defaultApiFetch,
  formatApiUrl,
  isApiError,
  onAuthFailure as defaultOnAuthFailure,
  onEmailVerificationRequired as defaultOnEmailVerificationRequired,
  refreshTokens as defaultRefreshTokens,
  type AuthFailureCallback,
  type EmailVerificationRequiredCallback,
} from "@/shared/api"
import {
  getAppLocale as defaultGetAppLocale,
  type AppLocale,
} from "@/shared/i18n"
import type { ApiUserDto } from "../dto/user-api.dto"
import type { ApiVerifyEmailResponseDto } from "../dto/verify-email-api.dto"
import { UserMapper } from "../mappers/user.mapper"
import { VerifyEmailMapper } from "../mappers/verify-email.mapper"

interface HttpAuthGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
  readonly apiFetch?: typeof defaultApiFetch
  readonly refreshTokens?: typeof defaultRefreshTokens
  readonly onAuthFailure?: typeof defaultOnAuthFailure
  readonly onEmailVerificationRequired?: typeof defaultOnEmailVerificationRequired
  readonly getLocale?: () => AppLocale
  readonly navigateToUrl?: (url: string) => void
}

function defaultNavigateToUrl(url: string): void {
  if (typeof window !== "undefined") {
    window.location.assign(url)
  }
}

export class HttpAuthGateway implements AuthGatewayPort {
  private readonly client: typeof defaultApiClient
  private readonly fetcher: typeof defaultApiFetch
  private readonly refreshTokenFn: typeof defaultRefreshTokens
  private readonly onAuthFailureFn: typeof defaultOnAuthFailure
  private readonly onEmailVerificationRequiredFn: typeof defaultOnEmailVerificationRequired
  private readonly getLocaleFn: () => AppLocale
  private readonly navigateToUrlFn: (url: string) => void

  constructor(dependencies: HttpAuthGatewayDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
    this.fetcher = dependencies.apiFetch ?? defaultApiFetch
    this.refreshTokenFn = dependencies.refreshTokens ?? defaultRefreshTokens
    this.onAuthFailureFn = dependencies.onAuthFailure ?? defaultOnAuthFailure
    this.onEmailVerificationRequiredFn =
      dependencies.onEmailVerificationRequired ??
      defaultOnEmailVerificationRequired
    this.getLocaleFn = dependencies.getLocale ?? defaultGetAppLocale
    this.navigateToUrlFn = dependencies.navigateToUrl ?? defaultNavigateToUrl
  }

  public async login(
    credentials: LoginCredentials
  ): Promise<Result<void, InvalidCredentialsError>> {
    try {
      await this.fetcher("/core-api/auth/login", {
        method: "POST",
        body: credentials,
        skipAuthRefresh: true,
        skipAuthRedirect: true,
      })
      // Tokens are set as HTTP-Only cookies by the server — nothing to store locally.
      return ok()
    } catch (error: unknown) {
      if (isApiError(error) && error.status === 401) {
        return err(createInvalidCredentialsError())
      }
      throw error
    }
  }

  public async signUp(
    credentials: SignUpCredentials
  ): Promise<Result<void, UserAlreadyExistsError | AuthValidationError>> {
    try {
      await this.fetcher("/core-api/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/ld+json",
        },
        body: {
          email: credentials.email,
          plainPassword: credentials.password,
          locale: this.getLocaleFn(),
        },
        skipAuthRefresh: true,
        skipAuthRedirect: true,
      })
      return ok()
    } catch (error: unknown) {
      if (isApiError(error) && (error.status === 422 || error.status === 400)) {
        const isDuplicateEmailViolation = error.violations.some(
          (v) =>
            v.propertyPath === "email" &&
            (v.code === SYMFONY_VIOLATION_CODES.UNIQUE_ENTITY_NOT_UNIQUE ||
              /already exists|already in use|taken|istnieje|zajęt/i.test(
                v.message
              ))
        )
        const isDuplicateInDescription =
          /email.*already exists|already exists.*email/i.test(error.message)

        if (isDuplicateEmailViolation || isDuplicateInDescription) {
          return err(createUserAlreadyExistsError())
        }

        if (error.status === 422) {
          return err(createAuthValidationError(error.violations, error.message))
        }
      }
      throw error
    }
  }

  public async resendVerificationEmail(
    email: string
  ): Promise<Result<void, TooManyRequestsError | AuthValidationError>> {
    try {
      await this.fetcher("/core-api/verify-email/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/ld+json",
        },
        body: {
          email,
          locale: this.getLocaleFn(),
        },
        skipAuthRefresh: true,
        skipAuthRedirect: true,
      })
      return ok()
    } catch (error: unknown) {
      if (isApiError(error) && error.status === 429) {
        return err(createTooManyRequestsError())
      }
      if (isApiError(error) && error.status === 422) {
        return err(createAuthValidationError(error.violations, error.message))
      }
      throw error
    }
  }

  public async requestPasswordReset(
    email: string
  ): Promise<Result<void, TooManyRequestsError | AuthValidationError>> {
    try {
      await this.fetcher("/core-api/reset-password/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/ld+json",
        },
        body: {
          email,
          locale: this.getLocaleFn(),
        },
        skipAuthRefresh: true,
        skipAuthRedirect: true,
      })
      return ok()
    } catch (error: unknown) {
      if (isApiError(error) && error.status === 429) {
        return err(createTooManyRequestsError())
      }
      if (isApiError(error) && error.status === 422) {
        return err(createAuthValidationError(error.violations))
      }
      throw error
    }
  }

  public async validatePasswordResetToken(
    token: string
  ): Promise<Result<void, PasswordResetError>> {
    const query = new URLSearchParams({ reset_token: token })

    try {
      const response = await this.fetcher<{ readonly isValid?: boolean }>(
        `/core-api/reset-password/validate?${query.toString()}`,
        {
          method: "GET",
          skipAuthRefresh: true,
          skipAuthRedirect: true,
        }
      )
      return response?.isValid === true
        ? ok()
        : err(createPasswordResetError("invalid_reset_link"))
    } catch (error: unknown) {
      if (isApiError(error) && [400, 404, 422].includes(error.status)) {
        return err(createPasswordResetError("invalid_reset_link"))
      }
      throw error
    }
  }

  public async resetPassword(
    credentials: PasswordResetCredentials
  ): Promise<Result<void, PasswordResetError | AuthValidationError>> {
    try {
      await this.fetcher("/core-api/reset-password/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/ld+json",
        },
        body: {
          token: credentials.token,
          plainPassword: credentials.password,
        },
        skipAuthRefresh: true,
        skipAuthRedirect: true,
      })
      return ok()
    } catch (error: unknown) {
      if (isApiError(error) && [400, 404].includes(error.status)) {
        return err(createPasswordResetError("invalid_reset_link"))
      }
      if (isApiError(error) && error.status === 422) {
        const hasPasswordViolation = error.violations.some(
          (violation) => violation.propertyPath === "plainPassword"
        )
        return hasPasswordViolation
          ? err(createAuthValidationError(error.violations))
          : err(createPasswordResetError("invalid_reset_link"))
      }
      throw error
    }
  }

  public async verifyEmail(
    params: VerifyEmailParams
  ): Promise<Result<void, EmailVerificationError>> {
    const query = new URLSearchParams({
      expires: params.expires,
      id: params.id,
      signature: params.signature,
      token: params.token,
    })

    try {
      const response = await this.fetcher<ApiVerifyEmailResponseDto>(
        `/core-api/verify-email?${query.toString()}`,
        {
          method: "POST",
          skipAuthRefresh: true,
          skipAuthRedirect: true,
        }
      )
      return VerifyEmailMapper.toDomain(response)
    } catch (error: unknown) {
      const domainError = VerifyEmailMapper.fromError(error)
      if (domainError !== null) {
        return err(domainError)
      }
      throw error
    }
  }

  public startOAuthSignIn(params: OAuthSignInParams): void {
    const query = new URLSearchParams()
    if (params.origin) {
      query.set("origin", params.origin)
    }
    if (params.redirectUrl) {
      query.set("redirectUrl", params.redirectUrl)
    }

    const basePath = formatApiUrl(
      `/auth/oauth/${encodeURIComponent(params.provider)}`
    )
    const queryString = query.toString()
    const targetUrl = queryString ? `${basePath}?${queryString}` : basePath

    this.navigateToUrlFn(targetUrl)
  }

  public async logout(): Promise<void> {
    try {
      await this.fetcher("/core-api/auth/logout", {
        method: "POST",
        // No body — the refresh_token cookie is sent automatically by the browser.
        // The server reads it, revokes the token, and clears both auth cookies.
        skipAuthRefresh: true,
        skipAuthRedirect: true,
      })
    } catch {
      // Best-effort: server clears cookies regardless; local cleanup follows in the use-case.
    }
  }

  public async getCurrentUser(): Promise<User | null> {
    try {
      const response = await this.client.get<ApiUserDto>("/core-api/users/me", {
        skipAuthRedirect: true,
      })
      return UserMapper.toDomainOrNull(response)
    } catch {
      return null
    }
  }

  public async refreshTokens(): Promise<boolean> {
    // The refresh_token cookie is sent automatically; no manual token needed.
    return this.refreshTokenFn()
  }

  public onAuthFailure(callback: AuthFailureCallback): () => void {
    return this.onAuthFailureFn(callback)
  }

  public onEmailVerificationRequired(
    callback: EmailVerificationRequiredCallback
  ): () => void {
    return this.onEmailVerificationRequiredFn(callback)
  }
}

export const authGateway = new HttpAuthGateway()
