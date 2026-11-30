import { isValid, parseISO } from "date-fns"
import { err, ok, type Result } from "@/shared/result"

export type UtcIsoString = string & { readonly __brand: "UtcIsoString" }

export interface InvalidUtcInstantError {
  readonly kind: "invalid_utc_instant"
  readonly input: string
  readonly message: string
}

export interface InvalidLocalDateTimeError {
  readonly kind: "invalid_local_datetime"
  readonly input: string
  readonly message: string
}

export type DateTimeError = InvalidUtcInstantError | InvalidLocalDateTimeError

const ISO_INSTANT_WITH_TZ_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)$/

function createInvalidUtcInstantError(input: string): InvalidUtcInstantError {
  return Object.freeze({
    kind: "invalid_utc_instant",
    input,
    message: `Invalid UTC ISO-8601 instant: "${input}"`,
  })
}

export function parseUtcInstant(iso: string | null | undefined): Date | null {
  if (typeof iso !== "string") {
    return null
  }

  const trimmed = iso.trim()
  if (!ISO_INSTANT_WITH_TZ_PATTERN.test(trimmed)) {
    return null
  }

  const parsed = parseISO(trimmed)
  return isValid(parsed) ? parsed : null
}

export function isUtcIsoString(value: unknown): value is UtcIsoString {
  if (typeof value !== "string") {
    return false
  }

  return parseUtcInstant(value) !== null
}

export function toUtcIsoString(
  raw: string
): Result<UtcIsoString, InvalidUtcInstantError> {
  const parsed = parseUtcInstant(raw)
  if (parsed === null) {
    return err(createInvalidUtcInstantError(raw))
  }

  const trimmed = raw.trim()
  if (trimmed.endsWith("Z")) {
    return ok(trimmed as UtcIsoString)
  }

  return ok(parsed.toISOString() as UtcIsoString)
}

export function asOptionalUtcIsoString(
  raw: string | null | undefined
): UtcIsoString | undefined {
  if (raw === null || raw === undefined || raw.trim() === "") {
    return undefined
  }

  const result = toUtcIsoString(raw)
  return result.ok ? result.value : undefined
}
