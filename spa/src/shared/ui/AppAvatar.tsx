import * as React from "react"
import { PrimitiveAvatar, AvatarFallback } from "@/shared/ui"
import { cn } from "@/shared/lib/utils"

interface AvatarBaseProps {
  size: "small" | "medium" | "large"
  ariaLabel?: string
  ariaHidden?: boolean
  isCircle?: boolean
  className?: string
  src?: string | null
  onClick?: () => void
}

export type AvatarProps = AvatarBaseProps &
  ({ initials: string; icon?: never } | { icon: React.ReactNode; initials?: never })

export function AppAvatar({
  initials,
  icon,
  size,
  ariaLabel,
  ariaHidden,
  isCircle = true,
  className,
  src,
  onClick,
}: AvatarProps) {
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null)

  const primitiveSize =
    size === "small" ? "sm" : size === "large" ? "lg" : "default"

  const sizeClass =
    size === "small"
      ? "h-6 w-6 text-xs"
      : size === "large"
        ? "h-10 w-10 text-sm"
        : "h-8 w-8 text-sm"

  const iconSizeClass =
    size === "small"
      ? "[&_svg:not([class*='size-'])]:size-3.5"
      : size === "large"
        ? "[&_svg:not([class*='size-'])]:size-5"
        : "[&_svg:not([class*='size-'])]:size-4"

  const rounding = isCircle ? "rounded-full" : "rounded-lg"
  const afterRounding = isCircle ? "after:rounded-full" : "after:rounded-lg"
  const resolvedAriaLabel =
    ariaLabel || (initials ? `Avatar ${initials}` : "Avatar")

  const trimmedUrl =
    typeof src === "string" && src.trim() !== "" ? src.trim() : null
  const showImage = trimmedUrl !== null && failedUrl !== trimmedUrl

  return (
    <PrimitiveAvatar
      size={primitiveSize}
      className={cn(sizeClass, rounding, afterRounding, className)}
      onClick={onClick}
    >
      {showImage ? (
        <img
          src={trimmedUrl}
          alt={resolvedAriaLabel}
          className={cn("aspect-square size-full object-cover", rounding)}
          onError={() => setFailedUrl(trimmedUrl)}
        />
      ) : (
        <AvatarFallback
          className={cn(
            "flex items-center justify-center bg-primary font-medium text-primary-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0",
            iconSizeClass,
            rounding
          )}
          aria-label={resolvedAriaLabel}
          aria-hidden={ariaHidden}
        >
          {icon ?? initials}
        </AvatarFallback>
      )}
    </PrimitiveAvatar>
  )
}
