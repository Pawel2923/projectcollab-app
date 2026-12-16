import { ChevronDown, ChevronsUp, ChevronUp, Equal } from "lucide-react"
import { cn } from "@/shared/lib/utils"
import type { IssuePriority } from "../../domain/models/issue"
import { formatIssuePriorityLabel } from "../issue-labels"

export interface IssuePriorityBadgeProps {
  readonly priority: IssuePriority
  readonly iconSize?: number
  readonly asBlock?: boolean
  readonly className?: string
}

const PRIORITY_BADGE_CLASSES: Readonly<Record<IssuePriority, string>> = {
  low: "bg-priority-low text-priority-low-foreground",
  medium: "bg-priority-medium text-priority-medium-foreground",
  high: "bg-priority-high text-priority-high-foreground",
  critical: "bg-priority-critical text-priority-critical-foreground",
}

function PriorityIcon({
  priority,
  size,
}: {
  readonly priority: IssuePriority
  readonly size: number
}) {
  switch (priority) {
    case "low":
      return (
        <ChevronDown
          className="shrink-0 text-priority-low-foreground"
          size={size}
          aria-hidden="true"
        />
      )
    case "medium":
      return (
        <Equal
          className="shrink-0 text-priority-medium-foreground"
          size={size}
          aria-hidden="true"
        />
      )
    case "high":
      return (
        <ChevronUp
          className="shrink-0 text-priority-high-foreground"
          size={size}
          aria-hidden="true"
        />
      )
    case "critical":
      return (
        <ChevronsUp
          className="shrink-0 text-priority-critical-foreground"
          size={size}
          aria-hidden="true"
        />
      )
  }
}

export function IssuePriorityBadge({
  priority,
  iconSize = 14,
  asBlock = false,
  className,
}: IssuePriorityBadgeProps) {
  const label = formatIssuePriorityLabel(priority)

  if (asBlock) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tracking-wide uppercase",
          PRIORITY_BADGE_CLASSES[priority],
          className
        )}
      >
        <PriorityIcon priority={priority} size={iconSize} />
        <span>{label}</span>
      </span>
    )
  }

  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <PriorityIcon priority={priority} size={iconSize} />
      <span>{label}</span>
    </span>
  )
}
