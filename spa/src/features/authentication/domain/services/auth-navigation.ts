const INVALID_REDIRECT_URLS: readonly string[] = Object.freeze([
  "/",
  "/email-verified",
  "/logout",
  "/signin",
  "/signup",
  "/verify-email",
  "/reset-password",
  "/reset-password/form",
  "/reset-password/sent",
  "/verify-email/verify",
])

export const DEFAULT_POST_LOGIN_REDIRECT = "/organizations"
export const DEFAULT_POST_LOGOUT_REDIRECT = "/signin"

/**
 * Resolves an internal SPA route path against a base path (e.g. "/spa/")
 * without double-prefixing paths that already include the base path.
 */
export function buildAppUrl(path: string, baseUrl = "/"): string {
  const normalizedBase = baseUrl.replace(/\/+$/, "")
  const normalizedPath = path.startsWith("/") ? path : `/${path}`

  if (!normalizedBase) {
    return normalizedPath
  }

  if (
    normalizedPath === normalizedBase ||
    normalizedPath.startsWith(`${normalizedBase}/`)
  ) {
    return normalizedPath
  }

  return `${normalizedBase}${normalizedPath}`
}

// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/

function normalizeRedirectPathname(path: string): string {
  const withoutFragment = path.split("#", 1)[0] ?? path
  const withoutQuery = withoutFragment.split("?", 1)[0] ?? withoutFragment
  const collapsed =
    withoutQuery.length > 1 ? withoutQuery.replace(/\/+$/, "") : withoutQuery
  return (collapsed || "/").toLowerCase()
}

/**
 * Returns a safe, validated application redirect path after successful sign in.
 * Filters out external redirects, protocol-relative paths, backslash prefixes,
 * control characters, and auth loop destinations.
 */
export function getPostLoginRedirect(redirectUrl?: string | null): string {
  if (!redirectUrl || typeof redirectUrl !== "string") {
    return DEFAULT_POST_LOGIN_REDIRECT
  }

  const trimmed = redirectUrl.trim()
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    CONTROL_CHAR_PATTERN.test(trimmed)
  ) {
    return DEFAULT_POST_LOGIN_REDIRECT
  }

  const normalizedPathname = normalizeRedirectPathname(trimmed)
  if (INVALID_REDIRECT_URLS.includes(normalizedPathname)) {
    return DEFAULT_POST_LOGIN_REDIRECT
  }

  return trimmed
}
