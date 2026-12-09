import * as React from "react"
import { Loader2, RefreshCw } from "lucide-react"
import { m } from "@/paraglide/messages"
import { Button } from "@/shared/ui"
import type {
  IssueResolution,
  IssueStatus,
  ProjectSprint,
} from "../../../domain/models/issue"
import { useSprintIssuesQuery } from "../../hooks/use-sprints"
import { IssuesListTable } from "../IssuesListTable"

export interface SprintBacklogProps {
  readonly organizationId: number
  readonly projectId: number
  readonly sprint: ProjectSprint
  readonly canManageSprints: boolean
  readonly statuses: readonly IssueStatus[]
  readonly resolutions: readonly IssueResolution[]
}

export function SprintBacklog({
  organizationId,
  projectId,
  sprint,
  canManageSprints,
  statuses,
  resolutions,
}: SprintBacklogProps) {
  const [expandedIssueIds, setExpandedIssueIds] = React.useState<
    ReadonlySet<number>
  >(() => new Set())

  const sprintIssuesQuery = useSprintIssuesQuery(
    projectId,
    sprint.id,
    sprint.iri
  )

  const handleToggleExpand = React.useCallback((issueId: number) => {
    setExpandedIssueIds((prev) => {
      const next = new Set(prev)
      if (next.has(issueId)) {
        next.delete(issueId)
      } else {
        next.add(issueId)
      }
      return next
    })
  }, [])

  if (sprintIssuesQuery.isLoading && !sprintIssuesQuery.data) {
    return (
      <div
        className="flex items-center justify-center gap-2 p-4 text-sm text-muted-foreground"
        aria-busy="true"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        <span>{m.sprints_backlog_loading()}</span>
      </div>
    )
  }

  if (sprintIssuesQuery.isError) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
      >
        <span>{m.sprints_backlog_error()}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void sprintIssuesQuery.refetch()}
          disabled={sprintIssuesQuery.isFetching}
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          <span>{m.projects_retry_button()}</span>
        </Button>
      </div>
    )
  }

  return (
    <div className="mt-4 space-y-2">
      <h4 className="text-sm font-semibold">{m.sprints_backlog_heading()}</h4>
      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <IssuesListTable
          organizationId={organizationId}
          projectId={projectId}
          issues={sprintIssuesQuery.data ?? []}
          statuses={statuses}
          resolutions={resolutions}
          expandedIssueIds={expandedIssueIds}
          onToggleExpand={handleToggleExpand}
          canEdit={false}
          allowReorder={false}
          canDragIssues={canManageSprints}
          dragPurpose="sprint-assignment"
          dragSourceSprintId={sprint.id}
          activeDropZone={null}
          activeDragIssue={null}
          detailSource="sprints"
          emptyMessage={m.sprints_backlog_empty()}
        />
      </div>
    </div>
  )
}
