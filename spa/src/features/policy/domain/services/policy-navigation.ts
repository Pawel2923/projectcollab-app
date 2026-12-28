export const DEFAULT_POLICY_REFERER = "/"

// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/

/**
 * Validates a policy page `referer` query parameter so back navigation can only
 * target safe same-origin relative SPA paths.
 */
export function sanitizePolicyReferer(referer?: unknown): string {
  if (typeof referer !== "string") {
    return DEFAULT_POLICY_REFERER
  }

  const trimmed = referer.trim()
  if (
    trimmed.length === 0 ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    CONTROL_CHAR_PATTERN.test(trimmed)
  ) {
    return DEFAULT_POLICY_REFERER
  }

  return trimmed
}
