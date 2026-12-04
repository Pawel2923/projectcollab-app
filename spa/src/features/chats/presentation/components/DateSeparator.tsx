import { parseUtcInstant, type UtcIsoString } from "@/shared/datetime"
import { getAppLocale } from "@/shared/i18n"

export interface DateSeparatorProps {
  readonly createdAt: UtcIsoString
}

export function DateSeparator({ createdAt }: DateSeparatorProps) {
  const date = parseUtcInstant(createdAt)
  if (!date) {
    return null
  }

  const locale = getAppLocale()
  const formatted = date.toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  })

  return (
    <div className="my-4 flex justify-center">
      <time
        dateTime={createdAt}
        className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground"
      >
        {formatted}
      </time>
    </div>
  )
}
