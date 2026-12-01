import * as React from "react"
import {
  formatUtcDateTime,
  parseUtcInstant,
  type DateTimeDisplayPreset,
} from "@/shared/datetime"
import type { AppLocale } from "@/shared/i18n"

export interface FormattedDateTimeProps extends Omit<
  React.ComponentProps<"time">,
  "dateTime" | "children"
> {
  readonly value: string | null | undefined
  readonly preset?: DateTimeDisplayPreset
  readonly locale?: AppLocale | string
  readonly timeZone?: string
  readonly intlOptions?: Intl.DateTimeFormatOptions
  readonly fallback?: string
}

export function FormattedDateTime({
  value,
  preset = "dateTime",
  locale,
  timeZone,
  intlOptions,
  fallback = "—",
  ...props
}: FormattedDateTimeProps) {
  const parsed = parseUtcInstant(value)
  if (parsed === null || typeof value !== "string") {
    return <span>{fallback}</span>
  }

  const formatted = formatUtcDateTime(value, {
    preset,
    locale,
    timeZone,
    intlOptions,
    fallback,
  })

  return (
    <time dateTime={value} {...props}>
      {formatted}
    </time>
  )
}
