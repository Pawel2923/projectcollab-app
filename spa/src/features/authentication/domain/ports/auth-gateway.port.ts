import type { Result } from "@/shared/result"
import type {
  AuthValidationError,
  EmailVerificationError,
  InvalidCredentialsError,
  PasswordResetError,
  TooManyRequestsError,
  UserAlreadyExistsError,
} from "../errors/auth-error"
import type { LoginCredentials, SignUpCredentials } from "../models/credentials"
import type { VerifyEmailParams } from "../models/email-verification"
import type { OAuthSignInParams } from "../models/oauth"
import type { PasswordResetCredentials } from "../models/password-reset"
import type { User } from "../models/user"

export interface AuthGatewayPort {
  login(
    credentials: LoginCredentials
  ): Promise<Result<void, InvalidCredentialsError>>
  signUp(
    credentials: SignUpCredentials
  ): Promise<Result<void, UserAlreadyExistsError | AuthValidationError>>
  resendVerificationEmail(
    email: string
  ): Promise<Result<void, TooManyRequestsError | AuthValidationError>>
  requestPasswordReset(
    email: string
  ): Promise<Result<void, TooManyRequestsError | AuthValidationError>>
  validatePasswordResetToken(
    token: string
  ): Promise<Result<void, PasswordResetError>>
  resetPassword(
    credentials: PasswordResetCredentials
  ): Promise<Result<void, PasswordResetError | AuthValidationError>>
  verifyEmail(
    params: VerifyEmailParams
  ): Promise<Result<void, EmailVerificationError>>
  /** Initiates browser-redirect OAuth 2.0 sign-in via the Symfony backend. */
  startOAuthSignIn(params: OAuthSignInParams): void
  /** Invalidates the refresh-token server-side and clears auth cookies. */
  logout(): Promise<void>
  getCurrentUser(): Promise<User | null>
  /** Exchanges the refresh-token cookie for a new access-token cookie. */
  refreshTokens(): Promise<boolean>
  onAuthFailure(callback: () => void): () => void
  onEmailVerificationRequired?(callback: () => void): () => void
}
