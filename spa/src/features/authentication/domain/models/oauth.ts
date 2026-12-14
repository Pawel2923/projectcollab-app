export const OAUTH_PROVIDERS = ["google", "microsoft-entra-id"] as const

export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number]
export type OAuthOrigin = "signin" | "signup"

export interface OAuthSignInParams {
  readonly provider: OAuthProvider
  readonly redirectUrl?: string
  readonly origin?: OAuthOrigin
}

export function isOAuthProvider(value: unknown): value is OAuthProvider {
  return (
    typeof value === "string" &&
    (OAUTH_PROVIDERS as readonly string[]).includes(value)
  )
}
