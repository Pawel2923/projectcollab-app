import { getAppLocale, type AppLocale } from "@/shared/i18n"
import { parseUtcInstant } from "./utc-instant"

export type DateTimeDisplayPreset = "dateTime" | "date" | "time"

export interface FormatUtcDateTimeOptions {
  readonly locale?: AppLocale | string
  readonly preset?: DateTimeDisplayPreset
  readonly timeZone?: string
  readonly intlOptions?: Intl.DateTimeFormatOptions
  readonly fallback?: string
}

const PRESET_OPTIONS: Readonly<
  Record<DateTimeDisplayPreset, Intl.DateTimeFormatOptions>
> = Object.freeze({
  dateTime: Object.freeze({ dateStyle: "medium", timeStyle: "short" }),
  date: Object.freeze({ dateStyle: "medium" }),
  time: Object.freeze({ timeStyle: "short" }),
})

/**
 * Formats an opaque UTC ISO-8601 instant into a human-readable string in the user's
 * browser timezone using `Intl.DateTimeFormat`.
 */
export function formatUtcDateTime(
  utcIso: string | null | undefined,
  options: FormatUtcDateTimeOptions = {}
): string {
  const fallback = options.fallback ?? ""
  const parsed = parseUtcInstant(utcIso)
  if (parsed === null) {
    return fallback
  }

  const locale = options.locale ?? getAppLocale()
  const baseOptions =
    options.intlOptions ?? PRESET_OPTIONS[options.preset ?? "dateTime"]

  const formatterOptions: Intl.DateTimeFormatOptions = options.timeZone
    ? { ...baseOptions, timeZone: options.timeZone }
    : baseOptions

  return new Intl.DateTimeFormat(locale, formatterOptions).format(parsed)
}
