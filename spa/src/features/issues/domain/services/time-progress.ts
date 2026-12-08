import { parseEstimatedTime } from "./estimated-time"

const INTEGER_MINUTES_PATTERN = /^\d+$/

export function calculateIssueTimeProgress(
  loggedMinutes: number | null | undefined,
  estimatedMinutes: number | null | undefined
): number | null {
  if (
    typeof estimatedMinutes !== "number" ||
    !Number.isFinite(estimatedMinutes) ||
    estimatedMinutes <= 0
  ) {
    return null
  }

  if (
    typeof loggedMinutes !== "number" ||
    !Number.isFinite(loggedMinutes) ||
    loggedMinutes <= 0
  ) {
    return 0
  }

  const percentage = Math.round((loggedMinutes / estimatedMinutes) * 100)
  return Math.max(0, Math.min(100, percentage))
}

/**
 * Parses a time input field value:
 * - empty/whitespace => null (clear value)
 * - plain non-negative integer string ("90") => 90 minutes
 * - formatted duration ("1w 2d 3h 4m") => total minutes
 * - invalid string => undefined
 */
export function parseIssueTimeInput(
  value: string | null | undefined
): number | null | undefined {
  const trimmed = (value ?? "").trim()
  if (trimmed === "") {
    return null
  }

  if (INTEGER_MINUTES_PATTERN.test(trimmed)) {
    return Number.parseInt(trimmed, 10)
  }

  const parsed = parseEstimatedTime(trimmed)
  return parsed === null ? undefined : parsed
}
