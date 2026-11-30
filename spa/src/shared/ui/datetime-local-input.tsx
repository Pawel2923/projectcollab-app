import * as React from "react"
import {
  localDateTimeInputToUtcIso,
  utcIsoToLocalDateTimeInput,
  type UtcIsoString,
} from "@/shared/datetime"
import { Input } from "./input"

export interface DateTimeLocalInputProps extends Omit<
  React.ComponentProps<"input">,
  "type"
> {
  /**
   * Optional opaque UTC ISO-8601 instant from the API.
   * When provided, it is automatically formatted into browser-local `YYYY-MM-DDTHH:mm`
   * using `date-fns` `format` without manual string slicing.
   */
  readonly utcValue?: string | null
  /**
   * Optional callback invoked with the UTC ISO-8601 string (or `null` when cleared)
   * whenever the user edits the local datetime input.
   */
  readonly onUtcValueChange?: (utcIso: UtcIsoString | null) => void
}

export function DateTimeLocalInput({
  utcValue,
  onUtcValueChange,
  value,
  onChange,
  ...props
}: DateTimeLocalInputProps) {
  const isUtcControlled = utcValue !== undefined
  const resolvedValue = isUtcControlled
    ? utcIsoToLocalDateTimeInput(utcValue)
    : value

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    onChange?.(event)

    if (onUtcValueChange) {
      const nextLocal = event.target.value.trim()
      if (nextLocal === "") {
        onUtcValueChange(null)
        return
      }

      const converted = localDateTimeInputToUtcIso(nextLocal)
      if (converted.ok) {
        onUtcValueChange(converted.value)
      }
    }
  }

  return (
    <Input
      type="datetime-local"
      value={resolvedValue}
      onChange={handleChange}
      {...props}
    />
  )
}
