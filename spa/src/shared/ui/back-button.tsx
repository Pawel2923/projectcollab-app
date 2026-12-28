import { ChevronLeftIcon } from "lucide-react"
import { Link } from "@tanstack/react-router"
import { Button } from "@/shared/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/tooltip"
import { cn } from "@/shared/lib/utils"
import { m } from "@/paraglide/messages"

export interface BackButtonProps {
  href: string
  label?: string
  ariaLabel?: string
  position?: "fixed" | "absolute"
  className?: string
}

// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/

function resolveSafeInternalHref(href: string): string {
  const trimmed = href.trim()
  if (
    trimmed.length === 0 ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    CONTROL_CHAR_PATTERN.test(trimmed)
  ) {
    return "/"
  }
  return trimmed
}

export function BackButton({
  href,
  label,
  ariaLabel,
  position = "absolute",
  className,
}: BackButtonProps) {
  const displayLabel = label ?? m.common_back()
  const safeHref = resolveSafeInternalHref(href)

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className={cn(
              "top-4 left-4 border bg-background shadow-sm dark:bg-background",
              position,
              className
            )}
            aria-label={ariaLabel ?? displayLabel}
            render={<Link to={safeHref} />}
          >
            <ChevronLeftIcon aria-hidden="true" />
          </Button>
        }
      />
      <TooltipContent>{displayLabel}</TooltipContent>
    </Tooltip>
  )
}
