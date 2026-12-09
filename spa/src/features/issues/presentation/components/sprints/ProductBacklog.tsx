import * as React from "react"
import { Loader2, RefreshCw } from "lucide-react"
import { m } from "@/paraglide/messages"
import { Button } from "@/shared/ui"
import type { IssueResolution, IssueStatus } from "../../../domain/models/issue"
import { useBacklogIssuesQuery } from "../../hooks/use-sprints"
import { IssuesListTable } from "../IssuesListTable"

export interface ProductBacklogProps {
  readonly organizationId: number
  readonly projectId: number
  readonly statuses: readonly IssueStatus[]
  readonly resolutions: readonly IssueResolution[]
}

export function ProductBacklog({
  organizationId,
  projectId,
  statuses,
  resolutions,
}: ProductBacklogProps) {
  const [expandedIssueIds, setExpandedIssueIds] = React.useState<
    ReadonlySet<number>
  >(() => new Set())

  const backlogQuery = useBacklogIssuesQuery(projectId)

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

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">
        {m.sprints_product_backlog_heading()}
      </h2>

      {backlogQuery.isLoading && !backlogQuery.data ? (
        <div
          className="flex items-center justify-center gap-2 rounded-lg border border-border bg-background p-8 text-sm text-muted-foreground"
          aria-busy="true"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span>{m.sprints_product_backlog_loading()}</span>
        </div>
      ) : backlogQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <span>{m.sprints_product_backlog_error()}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void backlogQuery.refetch()}
            disabled={backlogQuery.isFetching}
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span>{m.projects_retry_button()}</span>
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <IssuesListTable
            organizationId={organizationId}
            projectId={projectId}
            issues={backlogQuery.data ?? []}
            statuses={statuses}
            resolutions={resolutions}
            expandedIssueIds={expandedIssueIds}
            onToggleExpand={handleToggleExpand}
            canEdit={false}
            allowReorder={false}
            activeDropZone={null}
            activeDragIssue={null}
            detailSource="sprints"
            emptyMessage={m.sprints_product_backlog_empty()}
          />
        </div>
      )}
    </section>
  )
}
