import * as React from "react"
import { Link } from "@tanstack/react-router"
import {
  CheckIcon,
  ChevronsUpDownIcon,
  IterationCcwIcon,
  Loader2Icon,
  XIcon,
} from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import type { Result } from "@/shared/result"
import {
  Badge,
  Button,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/ui"
import type { IssueError } from "../../../domain/errors/issue-error"
import type { IssueDetail, ProjectSprint } from "../../../domain/models/issue"
import {
  getAssignableProjectSprints,
  resolveIssueAssignedSprint,
} from "../../../domain/services/sprints"
import { useMoveIssueToSprintMutation } from "../../hooks/use-sprints"
import { formatSprintStatusLabel } from "../../issue-labels"

export interface IssueSprintFieldProps {
  readonly organizationId: number
  readonly projectId: number
  readonly issue: IssueDetail
  readonly sprints: readonly ProjectSprint[]
  readonly isLoadingSprints?: boolean
  readonly canManageSprints: boolean
}

interface SprintFieldFeedback {
  readonly variant: "success" | "error"
  readonly message: string
}

export function IssueSprintField({
  organizationId,
  projectId,
  issue,
  sprints,
  isLoadingSprints = false,
  canManageSprints,
}: IssueSprintFieldProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [feedback, setFeedback] = React.useState<SprintFieldFeedback | null>(
    null
  )
  const moveIssueMutation = useMoveIssueToSprintMutation(projectId)

  const assignedSprint = React.useMemo(
    () => resolveIssueAssignedSprint(issue.sprintAssignments, sprints),
    [issue.sprintAssignments, sprints]
  )

  const assignableSprints = React.useMemo(
    () => getAssignableProjectSprints(sprints),
    [sprints]
  )

  const filteredAssignableSprints = React.useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) {
      return assignableSprints
    }
    return assignableSprints.filter((sprint) =>
      sprint.name.toLowerCase().includes(query)
    )
  }, [assignableSprints, search])

  const isPending = moveIssueMutation.isPending

  const handleAssignSprint = async (targetSprint: ProjectSprint | null) => {
    if (isPending) {
      return
    }
    if (
      (targetSprint === null && assignedSprint === null) ||
      (targetSprint !== null && assignedSprint?.id === targetSprint.id)
    ) {
      setOpen(false)
      return
    }

    setFeedback(null)
    setOpen(false)
    setSearch("")

    let result: Result<void, IssueError>
    try {
      result = await moveIssueMutation.mutateAsync({
        projectId,
        issue,
        targetSprint,
        sourceSprintId: assignedSprint?.id ?? null,
      })
    } catch {
      setFeedback({
        variant: "error",
        message: targetSprint
          ? m.sprints_issue_assign_error()
          : m.sprints_issue_to_backlog_error(),
      })
      return
    }

    if (result.ok) {
      setFeedback({
        variant: "success",
        message: targetSprint
          ? m.sprints_issue_assign_success({
              key: issue.key,
              name: targetSprint.name,
            })
          : m.sprints_issue_to_backlog_success({ key: issue.key }),
      })
    } else {
      setFeedback({
        variant: "error",
        message:
          result.error.kind === "forbidden"
            ? m.sprints_issue_assign_forbidden()
            : result.error.message ||
              (targetSprint
                ? m.sprints_issue_assign_error()
                : m.sprints_issue_to_backlog_error()),
      })
    }
  }

  return (
    <div className="grid gap-1.5">
      <Label>{m.issue_detail_sprint_label()}</Label>

      <div className="space-y-2">
        {canManageSprints && (
          <Popover
            open={open}
            onOpenChange={(nextOpen) => {
              setOpen(nextOpen)
              if (!nextOpen) {
                setSearch("")
              }
            }}
          >
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-between gap-2"
                  disabled={isPending}
                />
              }
            >
              <span className="inline-flex min-w-0 items-center gap-2 truncate">
                {isPending ? (
                  <Loader2Icon
                    className="size-4 shrink-0 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <IterationCcwIcon
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">
                  {assignedSprint
                    ? m.issue_detail_sprint_change()
                    : m.issue_detail_sprint_assign()}
                </span>
              </span>
              <ChevronsUpDownIcon
                className="size-4 shrink-0 opacity-50"
                aria-hidden="true"
              />
            </PopoverTrigger>

            <PopoverContent className="w-72 p-0" align="start">
              <div className="border-b border-border p-2">
                <Input
                  type="text"
                  autoComplete="off"
                  placeholder={m.issue_detail_sprint_search_placeholder()}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label={m.issue_detail_sprint_search_placeholder()}
                />
              </div>

              <div className="max-h-60 overflow-y-auto p-1">
                {isLoadingSprints && sprints.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                    <Loader2Icon
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>{m.issue_detail_sprint_loading()}</span>
                  </div>
                ) : filteredAssignableSprints.length === 0 ? (
                  <p className="px-2 py-4 text-center text-sm text-muted-foreground">
                    {m.issue_detail_sprint_empty_assignable()}
                  </p>
                ) : (
                  <ul className="space-y-0.5">
                    {filteredAssignableSprints.map((sprint) => {
                      const isSelected = assignedSprint?.id === sprint.id
                      return (
                        <li key={sprint.id}>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => void handleAssignSprint(sprint)}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors outline-none hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50",
                              isSelected && "bg-accent"
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <CheckIcon
                                className={cn(
                                  "size-4 shrink-0",
                                  isSelected ? "opacity-100" : "opacity-0"
                                )}
                                aria-hidden="true"
                              />
                              <span className="truncate font-medium">
                                {sprint.name}
                              </span>
                            </span>
                            <Badge
                              variant={
                                sprint.status === "started"
                                  ? "default"
                                  : "secondary"
                              }
                              className="shrink-0 text-[10px]"
                            >
                              {formatSprintStatusLabel(sprint.status)}
                            </Badge>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}

                {assignedSprint && (
                  <div className="mt-1 border-t border-border pt-1">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => void handleAssignSprint(null)}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
                    >
                      <XIcon className="size-4 shrink-0" aria-hidden="true" />
                      <span>{m.issue_detail_sprint_move_to_backlog()}</span>
                    </button>
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>
        )}

        {isLoadingSprints && sprints.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
            <span>{m.issue_detail_sprint_loading()}</span>
          </div>
        ) : assignedSprint ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                to="/organizations/$organizationId/projects/$projectId/sprints"
                params={{
                  organizationId: String(organizationId),
                  projectId: String(projectId),
                }}
                className="truncate font-medium hover:underline"
              >
                {assignedSprint.name}
              </Link>
              <Badge
                variant={
                  assignedSprint.status === "started" ? "default" : "secondary"
                }
                className="shrink-0 text-[10px]"
              >
                {formatSprintStatusLabel(assignedSprint.status)}
              </Badge>
            </div>
            {canManageSprints && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="shrink-0 text-muted-foreground hover:text-destructive"
                disabled={isPending}
                onClick={() => void handleAssignSprint(null)}
                aria-label={m.issue_detail_sprint_remove_aria({
                  name: assignedSprint.name,
                })}
              >
                {isPending ? (
                  <Loader2Icon
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <XIcon className="size-3.5" aria-hidden="true" />
                )}
              </Button>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {m.issue_detail_sprint_unassigned()}
          </p>
        )}

        {feedback && (
          <div
            role={feedback.variant === "error" ? "alert" : "status"}
            className={
              feedback.variant === "error"
                ? "rounded-md bg-destructive/15 px-2.5 py-2 text-xs text-destructive"
                : "rounded-md bg-emerald-500/15 px-2.5 py-2 text-xs text-emerald-700 dark:text-emerald-400"
            }
          >
            {feedback.message}
          </div>
        )}
      </div>
    </div>
  )
}
