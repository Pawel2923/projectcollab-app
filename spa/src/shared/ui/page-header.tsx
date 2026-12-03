import * as React from "react"
import { cn } from "@/shared/lib/utils"

export interface PageHeaderProps {
  readonly title: React.ReactNode
  readonly description?: React.ReactNode
  readonly actions?: React.ReactNode
  readonly className?: string
  readonly headingId?: string
}

export function PageHeader({
  title,
  description,
  actions,
  className,
  headingId = "page-title",
}: PageHeaderProps) {
  return (
    <header className={cn("space-y-2", className)} aria-labelledby={headingId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 id={headingId} className="text-3xl font-bold tracking-tight">
          {title}
        </h1>
        {actions ? (
          <div className="flex items-center gap-2">{actions}</div>
        ) : null}
      </div>
      {description ? (
        <p className="text-muted-foreground">{description}</p>
      ) : null}
    </header>
  )
}
