import * as React from "react"
import { useDraggable, useDroppable } from "@dnd-kit/core"
import { Link, useNavigate } from "@tanstack/react-router"
import { ChevronDown, ChevronRight, GripVertical } from "lucide-react"
import {
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { formatUtcDateTime } from "@/shared/datetime"
import { cn } from "@/shared/lib/utils"
import {
  AppAvatar,
  TableCell,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/shared/ui"
import type { BoardIssue } from "../../domain/models/issue"
import type {
  IssueListTreeRow,
  IssueRowDropZone,
} from "../../domain/services/issue-list-tree"
import { formatIssuePriorityLabel } from "../issue-labels"
import { IssuePriorityBadge } from "./IssuePriorityBadge"

export interface IssueListRowProps {
  readonly organizationId: number
  readonly projectId: number
  readonly row: IssueListTreeRow
  readonly statusLabel: string | null
  readonly resolutionLabel: string | null
  readonly canEdit: boolean
  readonly allowReorder: boolean
  readonly canDragIssues?: boolean
  readonly dragPurpose?: "issue-list" | "sprint-assignment"
  readonly dragSourceSprintId?: number | null
  readonly isValidParentTarget: boolean
  readonly overDropZone: IssueRowDropZone | null
  readonly onToggleExpand: (issueId: number) => void
  readonly detailSource?: "board" | "list" | "sprints"
}

export interface IssueListDragOverlayRowProps {
  readonly issue: BoardIssue
  readonly statusLabel?: string | null
}

export function IssueListDragOverlayRow({
  issue,
  statusLabel = null,
}: IssueListDragOverlayRowProps) {
  const formattedDueDate = issue.endDate
    ? formatUtcDateTime(issue.endDate, { preset: "date" })
    : null

  return (
    <div className="pointer-events-none flex w-full items-center justify-between gap-4 rounded-lg border border-l-4 border-primary/50 border-l-primary bg-card px-4 py-2.5 text-sm shadow-xl ring-2 ring-primary/20">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <GripVertical
          className="size-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <span className="shrink-0 font-semibold text-dark-primary">
          {issue.key}
        </span>
        <span className="truncate font-medium text-foreground">
          {issue.title}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {statusLabel && (
          <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
            {statusLabel}
          </span>
        )}
        <span className="inline-flex items-center">
          <IssuePriorityBadge priority={issue.priority} iconSize={14} />
        </span>
        {formattedDueDate && (
          <time
            dateTime={issue.endDate ?? undefined}
            className="hidden text-xs text-muted-foreground sm:inline"
          >
            {formattedDueDate}
          </time>
        )}
        {issue.assignees.length > 0 && (
          <div className="hidden items-center gap-1 md:flex">
            {issue.assignees.slice(0, 3).map((assignee) => (
              <AppAvatar
                key={assignee.iri || assignee.email}
                initials={generateUserInitials(assignee)}
                src={assignee.imageUrl ?? null}
                size="small"
                ariaLabel={getUserDisplayName(assignee)}
              />
            ))}
            {issue.assignees.length > 3 && (
              <div className="flex size-6 items-center justify-center rounded-full bg-muted text-xs font-medium">
                +{issue.assignees.length - 3}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function IssueListRow({
  organizationId,
  projectId,
  row,
  statusLabel,
  resolutionLabel,
  canEdit,
  allowReorder,
  canDragIssues,
  dragPurpose = "issue-list",
  dragSourceSprintId = null,
  isValidParentTarget,
  overDropZone,
  onToggleExpand,
  detailSource = "list",
}: IssueListRowProps) {
  const { issue, depth, hasChildren, isExpanded } = row
  const navigate = useNavigate()
  const canDrag = canDragIssues ?? (canEdit || allowReorder)
  const canDropOnRow =
    dragPurpose === "issue-list" && (allowReorder || isValidParentTarget)

  const {
    attributes: dragAttributes,
    listeners: dragListeners,
    setNodeRef: setDraggableRef,
    setActivatorNodeRef,
    isDragging,
  } = useDraggable({
    id: issue.iri,
    disabled: !canDrag,
    data:
      dragPurpose === "sprint-assignment"
        ? { issue, sourceSprintId: dragSourceSprintId }
        : undefined,
  })

  const { setNodeRef: setDroppableRef, isOver } = useDroppable({
    id: issue.iri,
    disabled: !canDrag || !canDropOnRow,
  })

  const setRowRef = React.useCallback(
    (node: HTMLTableRowElement | null) => {
      setDraggableRef(node)
      setDroppableRef(node)
    },
    [setDraggableRef, setDroppableRef]
  )

  const issueLinkParams = {
    organizationId: String(organizationId),
    projectId: String(projectId),
    issueId: String(issue.id),
  }

  const handleRowClick = (event: React.MouseEvent<HTMLTableRowElement>) => {
    const target = event.target as HTMLElement | null
    if (target?.closest("a, button")) {
      return
    }
    void navigate({
      to: "/organizations/$organizationId/projects/$projectId/issues/$issueId",
      params: issueLinkParams,
      search: { from: detailSource },
    })
  }

  const formattedCreatedAt = formatUtcDateTime(issue.createdAt, {
    preset: "date",
  })
  const formattedDueDate = issue.endDate
    ? formatUtcDateTime(issue.endDate, { preset: "date" })
    : null
  const formattedDueDateTime = issue.endDate
    ? formatUtcDateTime(issue.endDate, { preset: "dateTime" })
    : null
  const formattedStartDateTime = issue.startDate
    ? formatUtcDateTime(issue.startDate, { preset: "dateTime" })
    : null
  const reporterLabel = issue.reporter
    ? getUserDisplayName(issue.reporter)
    : null
  const priorityLabel = formatIssuePriorityLabel(issue.priority)

  const showTopEdge = isOver && allowReorder && overDropZone === "before"
  const showBottomEdge = isOver && allowReorder && overDropZone === "after"
  const showCenterDrop =
    isOver && isValidParentTarget && overDropZone === "center"

  return (
    <TableRow
      ref={setRowRef}
      onClick={handleRowClick}
      data-testid={`issue-list-row-${issue.id}`}
      data-issue-key={issue.key}
      data-depth={depth}
      data-drop-zone={
        showTopEdge
          ? "before"
          : showBottomEdge
            ? "after"
            : showCenterDrop
              ? "center"
              : undefined
      }
      className={cn(
        "cursor-pointer transition-colors hover:bg-muted/80",
        isDragging && "opacity-40",
        showTopEdge && "[&>td]:shadow-[inset_0_3px_0_0_var(--primary)]",
        showBottomEdge && "[&>td]:shadow-[inset_0_-3px_0_0_var(--primary)]",
        showCenterDrop && "bg-primary/10 ring-2 ring-primary/50 ring-inset"
      )}
    >
      <TableCell className="px-4">
        <div
          className="flex items-center gap-1"
          style={{ paddingLeft: `${depth * 24}px` }}
        >
          {canDrag && (
            <button
              ref={setActivatorNodeRef}
              type="button"
              className="cursor-grab rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:cursor-grabbing"
              aria-label={
                dragPurpose === "sprint-assignment"
                  ? m.sprints_issue_drag_handle_aria({ key: issue.key })
                  : m.issues_list_drag_handle_aria({ key: issue.key })
              }
              onClick={(event) => event.stopPropagation()}
              {...dragListeners}
              {...dragAttributes}
            >
              <GripVertical className="size-4" aria-hidden="true" />
            </button>
          )}

          {hasChildren ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onToggleExpand(issue.id)
              }}
              className="rounded p-0.5 transition-colors hover:bg-accent"
              aria-label={
                isExpanded
                  ? m.issues_list_collapse_row()
                  : m.issues_list_expand_row()
              }
              aria-expanded={isExpanded}
            >
              {isExpanded ? (
                <ChevronDown className="size-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="size-4" aria-hidden="true" />
              )}
            </button>
          ) : (
            <span className="inline-block size-5 shrink-0" aria-hidden="true" />
          )}

          <Tooltip>
            <TooltipTrigger
              render={
                <Link
                  to="/organizations/$organizationId/projects/$projectId/issues/$issueId"
                  params={issueLinkParams}
                  search={{ from: detailSource }}
                  className="font-medium text-dark-primary hover:underline"
                >
                  {issue.key}
                </Link>
              }
            />
            <TooltipContent>
              <p>{m.issues_list_tooltip_key({ key: issue.key })}</p>
              <p className="text-xs text-muted-foreground">
                {m.issues_list_tooltip_created({ date: formattedCreatedAt })}
              </p>
            </TooltipContent>
          </Tooltip>
        </div>
      </TableCell>

      <TableCell className="max-w-xs px-4 whitespace-normal">
        <div style={{ paddingLeft: `${depth * 24}px` }}>
          <Tooltip>
            <TooltipTrigger
              render={
                <Link
                  to="/organizations/$organizationId/projects/$projectId/issues/$issueId"
                  params={issueLinkParams}
                  search={{ from: detailSource }}
                  className="block truncate font-medium text-foreground hover:underline"
                >
                  {issue.title}
                </Link>
              }
            />
            <TooltipContent className="max-w-md">
              <p className="font-medium">{issue.title}</p>
              {issue.description && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {issue.description.slice(0, 200)}
                  {issue.description.length > 200 ? "..." : ""}
                </p>
              )}
            </TooltipContent>
          </Tooltip>
        </div>
      </TableCell>

      <TableCell className="px-4">
        <Tooltip>
          <TooltipTrigger
            render={<span className="text-sm">{statusLabel ?? "—"}</span>}
          />
          <TooltipContent>
            {m.issues_list_tooltip_status({
              status: statusLabel ?? m.issues_list_tooltip_status_unknown(),
            })}
          </TooltipContent>
        </Tooltip>
      </TableCell>

      <TableCell className="px-4">
        <Tooltip>
          <TooltipTrigger
            render={
              <div className="inline-flex items-center gap-1 text-sm">
                <IssuePriorityBadge priority={issue.priority} iconSize={16} />
              </div>
            }
          />
          <TooltipContent>
            {m.issues_list_tooltip_priority({ priority: priorityLabel })}
          </TooltipContent>
        </Tooltip>
      </TableCell>

      <TableCell className="px-4">
        <Tooltip>
          <TooltipTrigger
            render={
              <span className="text-sm">
                {formattedDueDate ? (
                  <time dateTime={issue.endDate ?? undefined}>
                    {formattedDueDate}
                  </time>
                ) : (
                  "—"
                )}
              </span>
            }
          />
          <TooltipContent>
            {formattedDueDateTime ? (
              <>
                <p>
                  {m.issues_list_tooltip_due_date({
                    date: formattedDueDateTime,
                  })}
                </p>
                {formattedStartDateTime && (
                  <p className="text-xs text-muted-foreground">
                    {m.issues_list_tooltip_start_date({
                      date: formattedStartDateTime,
                    })}
                  </p>
                )}
              </>
            ) : (
              m.issues_list_tooltip_no_due_date()
            )}
          </TooltipContent>
        </Tooltip>
      </TableCell>

      <TableCell className="px-4">
        <div className="flex items-center gap-1">
          {issue.assignees.length > 0 ? (
            issue.assignees.slice(0, 3).map((assignee) => {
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
            })
          ) : (
            <Tooltip>
              <TooltipTrigger
                render={
                  <span className="text-sm text-muted-foreground">—</span>
                }
              />
              <TooltipContent>
                {m.issues_list_tooltip_no_assignees()}
              </TooltipContent>
            </Tooltip>
          )}
          {issue.assignees.length > 3 && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <div className="flex size-6 items-center justify-center rounded-full bg-muted text-xs font-medium">
                    +{issue.assignees.length - 3}
                  </div>
                }
              />
              <TooltipContent>
                {m.issues_list_tooltip_more_assignees({
                  count: String(issue.assignees.length - 3),
                })}
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </TableCell>

      <TableCell className="px-4">
        <Tooltip>
          <TooltipTrigger
            render={
              <span className="block max-w-44 truncate text-sm">
                {reporterLabel ?? "—"}
              </span>
            }
          />
          <TooltipContent>
            {m.issues_list_tooltip_reporter({
              reporter: reporterLabel ?? m.issues_list_tooltip_status_unknown(),
            })}
          </TooltipContent>
        </Tooltip>
      </TableCell>

      <TableCell className="px-4">
        <Tooltip>
          <TooltipTrigger
            render={<span className="text-sm">{resolutionLabel ?? "—"}</span>}
          />
          <TooltipContent>
            {resolutionLabel
              ? m.issues_list_tooltip_resolution({
                  resolution: resolutionLabel,
                })
              : m.issues_list_tooltip_unresolved()}
          </TooltipContent>
        </Tooltip>
      </TableCell>
    </TableRow>
  )
}
