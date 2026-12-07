import { Calendar, RefreshCcw } from "lucide-react"
import { m } from "@/paraglide/messages"
import { Badge, FormattedDateTime } from "@/shared/ui"
import type { ProjectSprint } from "../../domain/models/issue"

export interface ActiveSprintBannerProps {
  readonly sprint: ProjectSprint
}

export function ActiveSprintBanner({ sprint }: ActiveSprintBannerProps) {
  return (
    <div
      data-testid="kanban-active-sprint"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-4 py-2.5"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <Badge
          variant="secondary"
          className="inline-flex items-center gap-1.5 border border-border bg-background text-muted-foreground"
        >
          <RefreshCcw className="size-3.5" aria-hidden="true" />
          <span>{m.kanban_active_sprint_label()}</span>
        </Badge>
        <span className="text-sm font-semibold text-foreground">
          {sprint.name}
        </span>
        {sprint.goal && (
          <span className="text-sm text-muted-foreground">— {sprint.goal}</span>
        )}
      </div>

      {(sprint.startDate || sprint.endDate) && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
          {sprint.startDate && (
            <FormattedDateTime value={sprint.startDate} preset="date" />
          )}
          {sprint.startDate && sprint.endDate && (
            <span aria-hidden="true">–</span>
          )}
          {sprint.endDate && (
            <FormattedDateTime value={sprint.endDate} preset="date" />
          )}
        </div>
      )}
    </div>
  )
}
