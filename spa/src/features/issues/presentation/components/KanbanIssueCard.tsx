import * as React from "react"
import { useDraggable } from "@dnd-kit/core"
import { Link } from "@tanstack/react-router"
import {
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { formatUtcDateTime } from "@/shared/datetime"
import { cn } from "@/shared/lib/utils"
import { AppAvatar, Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui"
import type { BoardIssue } from "../../domain/models/issue"
import { formatEstimatedTime } from "../../domain/services/estimated-time"
import { IssuePriorityBadge } from "./IssuePriorityBadge"

export interface KanbanIssueCardProps {
  readonly organizationId: number
  readonly projectId: number
  readonly issue: BoardIssue
  readonly canMove: boolean
}

export interface KanbanIssueCardContentProps {
  readonly issue: BoardIssue
  readonly isOverlay?: boolean
}

export function KanbanIssueCardContent({
  issue,
  isOverlay = false,
}: KanbanIssueCardContentProps) {
  const formattedDueDate = issue.endDate
    ? formatUtcDateTime(issue.endDate, { preset: "date" })
    : null

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-3 rounded-xl border border-l-4 border-border border-l-primary bg-card p-3 text-left transition-colors",
        isOverlay ? "shadow-lg ring-2 ring-primary/40" : "hover:bg-hover"
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className="shrink-0 text-xs font-semibold text-dark-primary">
          {issue.key}
        </span>
        <span className="line-clamp-2 text-sm font-semibold text-foreground">
          {issue.title}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <Tooltip>
            <TooltipTrigger
              render={
                <span className="inline-flex items-center text-foreground">
                  <IssuePriorityBadge priority={issue.priority} iconSize={12} />
                </span>
              }
            />
            <TooltipContent>{m.kanban_card_priority_tooltip()}</TooltipContent>
          </Tooltip>

          {issue.estimatedMinutes !== null && issue.estimatedMinutes > 0 && (
            <>
              <span aria-hidden="true">|</span>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span>{formatEstimatedTime(issue.estimatedMinutes)}</span>
                  }
                />
                <TooltipContent>
                  {m.kanban_card_estimated_tooltip()}
                </TooltipContent>
              </Tooltip>
            </>
          )}

          {formattedDueDate && (
            <>
              <span aria-hidden="true">|</span>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <time dateTime={issue.endDate ?? undefined}>
                      {m.kanban_card_due_prefix({ date: formattedDueDate })}
                    </time>
                  }
                />
                <TooltipContent>
                  {m.kanban_card_due_date_tooltip()}
                </TooltipContent>
              </Tooltip>
            </>
          )}
        </div>

        {issue.assignees.length > 0 && (
          <div
            className="flex shrink-0 items-center gap-0.5"
            onClick={(event) => event.preventDefault()}
          >
            {issue.assignees.map((assignee) => {
              const label = getUserDisplayName(assignee)
              return (
                <Tooltip key={assignee.iri || assignee.email}>
                  <TooltipTrigger
                    render={
                      <span>
                        <AppAvatar
                          initials={generateUserInitials(assignee)}
                          src={assignee.imageUrl ?? null}
                          size="small"
                          ariaLabel={label}
                        />
                      </span>
                    }
                  />
                  <TooltipContent>{label}</TooltipContent>
                </Tooltip>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export function KanbanIssueCard({
  organizationId,
  projectId,
  issue,
  canMove,
}: KanbanIssueCardProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: issue.iri,
    disabled: !canMove,
  })

  const style: React.CSSProperties = {
    opacity: isDragging ? 0.35 : undefined,
  }

  return (
    <Link
      ref={setNodeRef}
      to="/organizations/$organizationId/projects/$projectId/issues/$issueId"
      params={{
        organizationId: String(organizationId),
        projectId: String(projectId),
        issueId: String(issue.id),
      }}
      search={{ from: "board" }}
      data-testid={`kanban-issue-${issue.id}`}
      data-issue-key={issue.key}
      style={style}
      className={cn(
        "block rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        canMove ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
      )}
      {...listeners}
      {...attributes}
    >
      <KanbanIssueCardContent issue={issue} />
    </Link>
  )
}
