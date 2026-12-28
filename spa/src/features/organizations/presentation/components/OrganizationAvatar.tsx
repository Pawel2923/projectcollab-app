import * as React from "react"
import { cn } from "@/shared/lib/utils"
import { generateOrganizationAcronym } from "../../domain/services/organization-filtering"

export interface OrganizationAvatarProps {
  readonly name?: string
  readonly imageUrl?: string | null
  readonly size?: "responsive" | "small" | "large"
  /**
   * When true (default), renders alt="" because the organization name is visible alongside the avatar.
   * When false (standalone or collapsed sidebar), renders alt={name} for screen readers.
   */
  readonly decorative?: boolean
  readonly className?: string
}

export function OrganizationAvatar({
  name,
  imageUrl,
  size = "responsive",
  decorative = true,
  className,
}: OrganizationAvatarProps) {
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null)

  const trimmedUrl =
    typeof imageUrl === "string" && imageUrl.trim() !== ""
      ? imageUrl.trim()
      : null
  const showImage = trimmedUrl !== null && failedUrl !== trimmedUrl
  const acronym = name ? generateOrganizationAcronym(name) : ""

  const sizeClass =
    size === "small"
      ? "size-6 text-xs"
      : size === "large"
        ? "size-10 text-sm"
        : "size-6 text-xs md:size-10 md:text-sm"

  const resolvedAlt = decorative ? "" : name?.trim() || "Organization"

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary font-medium text-primary-foreground select-none",
        sizeClass,
        className
      )}
      aria-hidden={decorative && !showImage ? true : undefined}
    >
      {showImage ? (
        <img
          src={trimmedUrl}
          alt={resolvedAlt}
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(trimmedUrl)}
        />
      ) : (
        <span
          aria-hidden={decorative ? true : undefined}
          aria-label={decorative ? undefined : resolvedAlt}
          role={decorative ? undefined : "img"}
        >
          {acronym}
        </span>
      )}
    </div>
  )
}
