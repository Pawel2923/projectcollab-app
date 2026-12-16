import { useDroppable } from "@dnd-kit/core"
import { Inbox } from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui"
import type { KanbanColumnGroup } from "../../domain/models/issue"
import { KanbanIssueCard } from "./KanbanIssueCard"

export interface KanbanColumnProps {
  readonly organizationId: number
  readonly projectId: number
  readonly column: KanbanColumnGroup
  readonly canMoveIssues: boolean
}

export function KanbanColumn({
  organizationId,
  projectId,
  column,
  canMoveIssues,
}: KanbanColumnProps) {
  const { status, issues } = column
  const { isOver, setNodeRef } = useDroppable({
    id: status.iri,
  })

  return (
    <section
      ref={setNodeRef}
      aria-label={status.value}
      data-testid={`kanban-column-${status.id}`}
      data-status-iri={status.iri}
      data-over={isOver ? "true" : "false"}
      className={cn(
        "flex min-h-64 flex-col gap-3 rounded-lg border border-border transition-colors",
        isOver ? "bg-tertiary ring-2 ring-primary/40" : "bg-background"
      )}
    >
      <header className="flex min-h-14 items-center justify-between gap-2 rounded-t-lg border-b border-border bg-muted px-3 py-2">
        <h2 className="truncate text-sm font-semibold text-foreground">
          {status.value}
        </h2>
        {issues.length > 0 && (
          <Tooltip>
            <TooltipTrigger
              render={
                <span
                  className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-secondary px-2 text-xs font-semibold text-secondary-foreground"
                  aria-label={m.kanban_column_count_aria_label({
                    count: String(issues.length),
                  })}
                >
                  {issues.length}
                </span>
              }
            />
            <TooltipContent>{m.kanban_column_count_tooltip()}</TooltipContent>
          </Tooltip>
        )}
      </header>

      <div className="flex flex-1 flex-col gap-3 px-2.5 pb-3">
        {issues.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-sm font-medium text-disabled">
            <Inbox className="size-5" aria-hidden="true" />
            <span>{m.kanban_column_empty()}</span>
          </div>
        ) : (
          issues.map((issue) => (
            <KanbanIssueCard
              key={issue.id}
              organizationId={organizationId}
              projectId={projectId}
              issue={issue}
              canMove={canMoveIssues}
            />
          ))
        )}
      </div>
    </section>
  )
}
