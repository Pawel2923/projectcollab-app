import { PrimitiveAvatar, AvatarFallback, AvatarImage } from "@/shared/ui"
import { cn } from "@/shared/lib/utils"

export interface AvatarProps {
  initials: string
  size: "small" | "medium" | "large"
  ariaLabel?: string
  ariaHidden?: boolean
  isCircle?: boolean
  className?: string
  src?: string
  onClick?: () => void
}

export function AppAvatar({
  initials,
  size,
  ariaLabel,
  ariaHidden,
  isCircle = true,
  className,
  src,
  onClick,
}: AvatarProps) {
  const primitiveSize =
    size === "small" ? "sm" : size === "large" ? "lg" : "default"

  const sizeClass =
    size === "small"
      ? "h-6 w-6 text-xs"
      : size === "large"
        ? "h-10 w-10 text-sm"
        : "h-8 w-8 text-sm"

  const rounding = isCircle ? "rounded-full" : "rounded-lg"
  const afterRounding = isCircle ? "after:rounded-full" : "after:rounded-lg"

  return (
    <PrimitiveAvatar
      size={primitiveSize}
      className={cn(sizeClass, rounding, afterRounding, className)}
      onClick={onClick}
    >
      <AvatarImage
        src={src}
        alt={ariaLabel || `Avatar ${initials}`}
        className={rounding}
      />
      <AvatarFallback
        className={cn(
          "flex items-center justify-center bg-primary font-medium text-primary-foreground",
          rounding
        )}
        aria-label={ariaLabel || `Avatar ${initials}`}
        aria-hidden={ariaHidden}
      >
        {initials}
      </AvatarFallback>
    </PrimitiveAvatar>
  )
}
