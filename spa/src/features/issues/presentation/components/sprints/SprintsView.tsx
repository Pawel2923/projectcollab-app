import * as React from "react"
import {
  DndContext,
  DragOverlay,
  defaultDropAnimationSideEffects,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
  type DropAnimation,
} from "@dnd-kit/core"
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2Icon,
  Loader2,
  RefreshCw,
  XIcon,
} from "lucide-react"
import { useUserContext } from "@/features/authentication"
import {
  canManageOrganization,
  useOrganizationMembersQuery,
} from "@/features/organizations"
import { useProjectMembersQuery } from "@/features/projects"
import { m } from "@/paraglide/messages"
import type { Result } from "@/shared/result"
import type { BoardIssue } from "../../../domain/models/issue"
import type { IssueError } from "../../../domain/errors/issue-error"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  PageHeader,
  TooltipProvider,
} from "@/shared/ui"
import { canManageProjectSprints } from "../../../domain/services/sprints"
import { useKanbanSensors } from "../../hooks/use-kanban-sensors"
import {
  useIssueResolutionsQuery,
  useIssueStatusesQuery,
  useProjectIssuesRealtimeSync,
  useProjectSprintsQuery,
} from "../../hooks/use-issues"
import { useMoveIssueToSprintMutation } from "../../hooks/use-sprints"
import { IssueListDragOverlayRow } from "../IssueListRow"
import { CreateSprintDialog } from "./CreateSprintDialog"
import { ProductBacklog } from "./ProductBacklog"
import type { SprintFeedback } from "./SprintAccordionItem"
import { SprintsList } from "./SprintsList"
import {
  parseSprintAssignmentDropId,
  PRODUCT_BACKLOG_DROP_ID,
} from "./sprint-assignment-dnd"

export interface SprintsViewProps {
  readonly organizationId: number
  readonly projectId: number
}

function SprintsLoadingSkeleton() {
  return (
    <div
      className="space-y-3 rounded-lg border border-border bg-background p-4"
      aria-busy="true"
      aria-label={m.sprints_loading()}
    >
      <div className="h-10 animate-pulse rounded bg-muted" />
      <div className="h-24 animate-pulse rounded bg-card/70" />
      <div className="h-24 animate-pulse rounded bg-card/70" />
    </div>
  )
}

interface SprintIssueDragData {
  readonly issue: BoardIssue
  readonly sourceSprintId: number | null
}

const SPRINT_DROP_ANIMATION: DropAnimation = {
  duration: 200,
  easing: "cubic-bezier(0.18, 0.67, 0.6, 1.22)",
  sideEffects: defaultDropAnimationSideEffects({
    styles: {
      active: {
        opacity: "0.4",
      },
    },
  }),
}

function isBoardIssue(value: unknown): value is BoardIssue {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "number" &&
    "iri" in value &&
    typeof value.iri === "string" &&
    "sprintAssignments" in value &&
    Array.isArray(value.sprintAssignments)
  )
}

function getSprintIssueDragData(value: unknown): SprintIssueDragData | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("issue" in value) ||
    !isBoardIssue(value.issue)
  ) {
    return null
  }

  const sourceSprintId = "sourceSprintId" in value ? value.sourceSprintId : null
  if (
    sourceSprintId !== null &&
    (typeof sourceSprintId !== "number" || !Number.isInteger(sourceSprintId))
  ) {
    return null
  }

  return { issue: value.issue, sourceSprintId }
}

export function SprintsView({ organizationId, projectId }: SprintsViewProps) {
  const userContext = useUserContext()
  const sensors = useKanbanSensors()
  const [feedback, setFeedback] = React.useState<SprintFeedback | null>(null)
  const [activeDrag, setActiveDrag] =
    React.useState<SprintIssueDragData | null>(null)

  const sprintsQuery = useProjectSprintsQuery(projectId)
  const statusesQuery = useIssueStatusesQuery(projectId)
  const resolutionsQuery = useIssueResolutionsQuery(projectId)
  const projectMembersQuery = useProjectMembersQuery(projectId)
  const organizationMembersQuery = useOrganizationMembersQuery(organizationId)
  const moveIssueMutation = useMoveIssueToSprintMutation(projectId)

  useProjectIssuesRealtimeSync(projectId)

  const sprints = React.useMemo(
    () => sprintsQuery.data ?? [],
    [sprintsQuery.data]
  )
  const statuses = React.useMemo(
    () => statusesQuery.data ?? [],
    [statusesQuery.data]
  )
  const resolutions = React.useMemo(
    () => resolutionsQuery.data ?? [],
    [resolutionsQuery.data]
  )
  const projectMembers = React.useMemo(
    () => projectMembersQuery.data ?? [],
    [projectMembersQuery.data]
  )

  const canManageSprints = React.useMemo(() => {
    const currentUser = userContext?.user
    return canManageProjectSprints({
      projectMembers,
      currentUserId: currentUser?.id ?? null,
      currentUserRoles: currentUser?.roles,
      canManageOrganization: canManageOrganization(
        organizationMembersQuery.data ?? [],
        currentUser
      ),
    })
  }, [organizationMembersQuery.data, projectMembers, userContext?.user])

  const activeDragStatusLabel = React.useMemo(() => {
    if (!activeDrag) {
      return null
    }
    return (
      statuses.find((status) => status.iri === activeDrag.issue.statusIri)
        ?.value ?? null
    )
  }, [activeDrag, statuses])

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDrag(getSprintIssueDragData(event.active.data.current))
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const dragData = getSprintIssueDragData(event.active.data.current)
    const dropId = event.over ? String(event.over.id) : null
    const sprintId = dropId ? parseSprintAssignmentDropId(dropId) : null
    const isProductBacklogDrop = dropId === PRODUCT_BACKLOG_DROP_ID
    setActiveDrag(null)

    if (dragData === null || (sprintId === null && !isProductBacklogDrop)) {
      return
    }

    const targetSprint =
      sprintId === null
        ? null
        : (sprints.find((sprint) => sprint.id === sprintId) ?? null)
    if (sprintId !== null && targetSprint === null) {
      return
    }

    let result: Result<void, IssueError>
    try {
      result = await moveIssueMutation.mutateAsync({
        projectId,
        issue: dragData.issue,
        targetSprint,
        sourceSprintId: dragData.sourceSprintId,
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
              key: dragData.issue.key,
              name: targetSprint.name,
            })
          : m.sprints_issue_to_backlog_success({ key: dragData.issue.key }),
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

  const isLoading = sprintsQuery.isLoading && !sprintsQuery.data
  const hasError = sprintsQuery.isError

  return (
    <TooltipProvider>
      <div className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
        <PageHeader
          title={m.sprints_page_title()}
          description={m.sprints_page_description()}
          actions={
            canManageSprints ? (
              <CreateSprintDialog
                projectId={projectId}
                onCreated={(sprint) =>
                  setFeedback({
                    variant: "success",
                    message: m.sprints_create_success({ name: sprint.name }),
                  })
                }
              />
            ) : undefined
          }
        />

        {feedback && (
          <div
            role={feedback.variant === "error" ? "alert" : "status"}
            className={
              feedback.variant === "error"
                ? "flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                : "flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400"
            }
          >
            <div className="flex items-center gap-2">
              {feedback.variant === "error" ? (
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2Icon
                  className="size-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>{feedback.message}</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setFeedback(null)}
              aria-label={m.common_close()}
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        )}

        <DndContext
          sensors={moveIssueMutation.isPending ? [] : sensors}
          collisionDetection={pointerWithin}
          onDragStart={handleDragStart}
          onDragEnd={(event) => void handleDragEnd(event)}
          onDragCancel={() => setActiveDrag(null)}
        >
          <div className="grid grid-cols-1 gap-6">
            {isLoading ? (
              <SprintsLoadingSkeleton />
            ) : hasError ? (
              <Card className="mx-auto max-w-lg text-center" role="alert">
                <CardHeader>
                  <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                    <AlertTriangle className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h2 className="text-xl font-bold tracking-tight">
                    {m.sprints_load_error_title()}
                  </h2>
                  <CardDescription>
                    {m.sprints_load_error_description()}
                  </CardDescription>
                </CardHeader>
                <CardContent />
                <CardFooter className="flex justify-center">
                  <Button
                    type="button"
                    onClick={() => {
                      void sprintsQuery.refetch()
                      void statusesQuery.refetch()
                      void resolutionsQuery.refetch()
                    }}
                    disabled={sprintsQuery.isFetching}
                  >
                    {sprintsQuery.isFetching ? (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{m.projects_retry_button()}</span>
                  </Button>
                </CardFooter>
              </Card>
            ) : (
              <SprintsList
                organizationId={organizationId}
                projectId={projectId}
                sprints={sprints}
                canManageSprints={canManageSprints}
                statuses={statuses}
                resolutions={resolutions}
                onFeedback={setFeedback}
              />
            )}

            <ProductBacklog
              organizationId={organizationId}
              projectId={projectId}
              statuses={statuses}
              resolutions={resolutions}
              canManageSprints={canManageSprints}
            />
          </div>
          <DragOverlay dropAnimation={SPRINT_DROP_ANIMATION}>
            {activeDrag ? (
              <IssueListDragOverlayRow
                issue={activeDrag.issue}
                statusLabel={activeDragStatusLabel}
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
    </TooltipProvider>
  )
}
