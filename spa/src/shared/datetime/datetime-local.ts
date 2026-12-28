import { format, isValid, parse } from "date-fns"
import { err, ok, type Result } from "@/shared/result"
import {
  parseUtcInstant,
  type InvalidLocalDateTimeError,
  type UtcIsoString,
} from "./utc-instant"

export const LOCAL_DATETIME_INPUT_FORMAT = "yyyy-MM-dd'T'HH:mm"
const LOCAL_DATETIME_INPUT_WITH_SECONDS_FORMAT = "yyyy-MM-dd'T'HH:mm:ss"

const LOCAL_DATETIME_MINUTES_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
const LOCAL_DATETIME_SECONDS_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/

function createInvalidLocalDateTimeError(
  input: string
): InvalidLocalDateTimeError {
  return Object.freeze({
    kind: "invalid_local_datetime",
    input,
    message: `Invalid datetime-local value: "${input}"`,
  })
}

export function parseLocalDateTimeInput(localValue: string): Date | null {
  const trimmed = localValue.trim()

  let formatPattern: string | null = null
  if (LOCAL_DATETIME_MINUTES_PATTERN.test(trimmed)) {
    formatPattern = LOCAL_DATETIME_INPUT_FORMAT
  } else if (LOCAL_DATETIME_SECONDS_PATTERN.test(trimmed)) {
    formatPattern = LOCAL_DATETIME_INPUT_WITH_SECONDS_FORMAT
  }

  if (formatPattern === null) {
    return null
  }

  const validated = parse(trimmed, formatPattern, new Date())
  if (!isValid(validated)) {
    return null
  }

  const localDate = new Date(trimmed)
  return isValid(localDate) ? localDate : null
}

/**
 * Converts an HTML `<input type="datetime-local">` string (e.g. `"2026-11-30T15:00"`)
 * interpreted in the browser's local timezone into a strict UTC ISO-8601 string.
 */
export function localDateTimeInputToUtcIso(
  localValue: string
): Result<UtcIsoString, InvalidLocalDateTimeError> {
  const localDate = parseLocalDateTimeInput(localValue)
  if (localDate === null) {
    return err(createInvalidLocalDateTimeError(localValue))
  }

  return ok(localDate.toISOString() as UtcIsoString)
}

/**
 * Formats a UTC ISO-8601 instant from the API into a browser-local `YYYY-MM-DDTHH:mm`
 * string suitable for prefilling `<input type="datetime-local">`.
 */
export function utcIsoToLocalDateTimeInput(
  utcIso: string | null | undefined
): string {
  const parsed = parseUtcInstant(utcIso)
  if (parsed === null) {
    return ""
  }

  return format(parsed, LOCAL_DATETIME_INPUT_FORMAT)
}
