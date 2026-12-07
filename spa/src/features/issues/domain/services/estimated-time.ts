const MINUTES_PER_HOUR = 60
const MINUTES_PER_DAY = MINUTES_PER_HOUR * 8
const MINUTES_PER_WEEK = MINUTES_PER_DAY * 5

const TIME_UNIT_MINUTES = {
  w: MINUTES_PER_WEEK,
  d: MINUTES_PER_DAY,
  h: MINUTES_PER_HOUR,
  m: 1,
} as const

type TimeUnitKey = keyof typeof TIME_UNIT_MINUTES

const FULL_TIME_STRING_PATTERN = /^(\d+[wdhm]\s*)+$/i
const TOKEN_PATTERN = /(\d+)([wdhm])/g

export function formatEstimatedTime(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "0m"
  }

  const normalized = Math.floor(minutes)
  const weeks = Math.floor(normalized / MINUTES_PER_WEEK)
  const days = Math.floor((normalized % MINUTES_PER_WEEK) / MINUTES_PER_DAY)
  const hours = Math.floor((normalized % MINUTES_PER_DAY) / MINUTES_PER_HOUR)
  const remainingMinutes = normalized % MINUTES_PER_HOUR

  const parts: string[] = []
  if (weeks > 0) parts.push(`${weeks}w`)
  if (days > 0) parts.push(`${days}d`)
  if (hours > 0) parts.push(`${hours}h`)
  if (remainingMinutes > 0) parts.push(`${remainingMinutes}m`)

  return parts.join(" ") || "0m"
}

export function isValidEstimatedTimeString(value?: string | null): boolean {
  if (!value) {
    return false
  }
  const trimmed = value.trim()
  if (trimmed === "") {
    return false
  }
  return FULL_TIME_STRING_PATTERN.test(trimmed)
}

export function parseEstimatedTime(value: string): number | null {
  if (!isValidEstimatedTimeString(value)) {
    return null
  }

  const normalized = value.trim().toLowerCase()
  let totalMinutes = 0
  TOKEN_PATTERN.lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = TOKEN_PATTERN.exec(normalized)) !== null) {
    const amount = Number.parseInt(match[1] ?? "0", 10)
    const unit = match[2] as TimeUnitKey
    totalMinutes += amount * TIME_UNIT_MINUTES[unit]
  }

  return totalMinutes
}
