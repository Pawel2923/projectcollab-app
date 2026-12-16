import * as React from "react"
import { useDroppable } from "@dnd-kit/core"
import { ArrowUpToLine, Inbox } from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  StaticCard,
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui"
import type {
  BoardIssue,
  IssueResolution,
  IssueStatus,
} from "../../domain/models/issue"
import {
  ISSUE_LIST_ROOT_DROP_ID,
  type IssueRowDropZone,
  buildIssueListTree,
  flattenVisibleIssueTree,
  isDescendantIssue,
} from "../../domain/services/issue-list-tree"
import { IssueListRow } from "./IssueListRow"

export interface IssuesListTableProps {
  readonly organizationId: number
  readonly projectId: number
  readonly issues: readonly BoardIssue[]
  readonly statuses: readonly IssueStatus[]
  readonly resolutions: readonly IssueResolution[]
  readonly expandedIssueIds: ReadonlySet<number>
  readonly onToggleExpand: (issueId: number) => void
  readonly canEdit: boolean
  readonly allowReorder: boolean
  readonly canDragIssues?: boolean
  readonly dragPurpose?: "issue-list" | "sprint-assignment"
  readonly dragSourceSprintId?: number | null
  readonly activeDropZone: {
    readonly overId: string
    readonly zone: IssueRowDropZone
  } | null
  readonly activeDragIssue: BoardIssue | null
  readonly detailSource?: "board" | "list" | "sprints"
  readonly emptyMessage?: string
  readonly tableContainerClassName?: string
}

function IssueListRootDropZone({ visible }: { readonly visible: boolean }) {
  const { setNodeRef, isOver } = useDroppable({
    id: ISSUE_LIST_ROOT_DROP_ID,
    disabled: !visible,
  })

  if (!visible) {
    return null
  }

  return (
    <div
      ref={setNodeRef}
      data-testid="issue-list-root-drop-zone"
      className={cn(
        "absolute inset-x-0 top-0 z-20 flex h-10 items-center justify-center gap-2 rounded-t-lg border-2 border-dashed px-4 text-sm font-medium shadow-sm backdrop-blur-xs transition-colors",
        isOver
          ? "border-primary bg-primary/15 text-primary"
          : "border-primary/40 bg-background/95 text-foreground"
      )}
    >
      <ArrowUpToLine className="size-4 shrink-0" aria-hidden="true" />
      <span>{m.issues_list_drop_to_root()}</span>
    </div>
  )
}

export function IssuesListTable({
  organizationId,
  projectId,
  issues,
  statuses,
  resolutions,
  expandedIssueIds,
  onToggleExpand,
  canEdit,
  allowReorder,
  canDragIssues,
  dragPurpose = "issue-list",
  dragSourceSprintId = null,
  activeDropZone,
  activeDragIssue,
  detailSource = "list",
  emptyMessage,
  tableContainerClassName,
}: IssuesListTableProps) {
  const statusByIri = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const status of statuses) {
      map.set(status.iri, status.value)
    }
    return map
  }, [statuses])

  const resolutionByIri = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const resolution of resolutions) {
      map.set(resolution.iri, resolution.value)
    }
    return map
  }, [resolutions])

  const rows = React.useMemo(() => {
    const tree = buildIssueListTree(issues)
    return flattenVisibleIssueTree(tree, expandedIssueIds)
  }, [issues, expandedIssueIds])

  if (rows.length === 0) {
    return (
      <StaticCard className="p-8 text-center text-muted-foreground">
        <div className="flex flex-col items-center gap-2">
          <Inbox className="size-10 opacity-60" aria-hidden="true" />
          <p className="text-sm">{emptyMessage ?? m.issues_list_empty()}</p>
        </div>
      </StaticCard>
    )
  }

  const showRootDropZone =
    canEdit &&
    activeDragIssue !== null &&
    activeDragIssue.parentIssueIri !== null

  return (
    <div className="relative">
      <IssueListRootDropZone visible={showRootDropZone} />
      <Table containerClassName={tableContainerClassName}>
        <TableHeader>
          <TableRow className="bg-muted hover:bg-muted">
            <TableHead className="w-36 px-4">
              {m.issues_list_col_issue()}
            </TableHead>
            <TableHead className="px-4">{m.issues_list_col_title()}</TableHead>
            <TableHead className="w-32 px-4">
              {m.issues_list_col_status()}
            </TableHead>
            <TableHead className="w-32 px-4">
              {m.issues_list_col_priority()}
            </TableHead>
            <TableHead className="w-32 px-4">
              {m.issues_list_col_due_date()}
            </TableHead>
            <TableHead className="w-40 px-4">
              {m.issues_list_col_assignees()}
            </TableHead>
            <TableHead className="w-44 px-4">
              {m.issues_list_col_reporter()}
            </TableHead>
            <TableHead className="w-32 px-4">
              {m.issues_list_col_resolution()}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const isValidParentTarget =
              canEdit &&
              activeDragIssue !== null &&
              activeDragIssue.iri !== row.issue.iri &&
              activeDragIssue.parentIssueIri !== row.issue.iri &&
              !isDescendantIssue(issues, activeDragIssue.iri, row.issue.iri)

            const isSameLevelSibling =
              activeDragIssue !== null &&
              activeDragIssue.parentIssueIri === row.issue.parentIssueIri

            const rowOverZone =
              activeDropZone?.overId === row.issue.iri
                ? activeDropZone.zone
                : null

            return (
              <IssueListRow
                key={row.issue.id}
                organizationId={organizationId}
                projectId={projectId}
                row={row}
                statusLabel={statusByIri.get(row.issue.statusIri) ?? null}
                resolutionLabel={
                  row.issue.resolutionIri
                    ? (resolutionByIri.get(row.issue.resolutionIri) ?? null)
                    : null
                }
                canEdit={canEdit}
                canDragIssues={canDragIssues}
                allowReorder={
                  allowReorder &&
                  activeDragIssue !== null &&
                  activeDragIssue.iri !== row.issue.iri &&
                  isSameLevelSibling
                }
                isValidParentTarget={isValidParentTarget}
                overDropZone={rowOverZone}
                onToggleExpand={onToggleExpand}
                dragPurpose={dragPurpose}
                dragSourceSprintId={dragSourceSprintId}
                detailSource={detailSource}
              />
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
