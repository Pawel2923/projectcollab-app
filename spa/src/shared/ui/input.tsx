import * as React from "react"
import { cn } from "@/shared/lib/utils"

export const AUTOFILL_IGNORE_ATTRIBUTES = {
  "data-1p-ignore": "true",
  "data-lpignore": "true",
  "data-bwignore": "true",
  "data-protonpass-ignore": "true",
  "data-form-type": "other",
} as const

function Input({
  className,
  type,
  autoComplete,
  ...props
}: React.ComponentProps<"input">) {
  const autofillIgnoreProps =
    autoComplete === "off" ? AUTOFILL_IGNORE_ATTRIBUTES : undefined

  return (
    <input
      type={type}
      autoComplete={autoComplete}
      data-slot="input"
      {...autofillIgnoreProps}
      className={cn(
        "flex h-9 w-full min-w-0 rounded-md border border-input bg-input/30 px-3 py-1 text-base transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
