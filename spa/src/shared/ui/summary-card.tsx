import * as React from "react"
import { cn } from "@/shared/lib/utils"
import { CardContent, CardHeader, CardTitle } from "./card"
import { StaticCard } from "./static-card"

export interface SummaryCardProps extends Omit<
  React.ComponentProps<"div">,
  "title"
> {
  readonly title: React.ReactNode
  readonly value: React.ReactNode
  readonly icon?: React.ReactNode
  readonly description?: React.ReactNode
  readonly isLoading?: boolean
  readonly tone?: "default" | "destructive"
}

function SummaryCard({
  title,
  value,
  icon,
  description,
  isLoading = false,
  tone = "default",
  className,
  ...props
}: SummaryCardProps) {
  const isDestructive = tone === "destructive"

  return (
    <StaticCard className={className} {...props}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle
          className={cn(
            "text-sm font-medium",
            isDestructive && "text-destructive"
          )}
        >
          {title}
        </CardTitle>
        {icon ? (
          <span
            className={cn(
              "inline-flex shrink-0",
              isDestructive ? "text-destructive" : "text-muted-foreground"
            )}
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div
            className="h-8 w-16 animate-pulse rounded bg-muted"
            aria-busy="true"
          />
        ) : (
          <div
            className={cn(
              "text-2xl font-bold tabular-nums",
              isDestructive && "text-destructive"
            )}
          >
            {value}
          </div>
        )}
        {description ? (
          <p className="text-xs text-muted-foreground">{description}</p>
        ) : null}
      </CardContent>
    </StaticCard>
  )
}

export { SummaryCard }
