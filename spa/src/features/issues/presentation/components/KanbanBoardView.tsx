import * as React from "react"
import {
  DndContext,
  DragOverlay,
  defaultDropAnimationSideEffects,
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
import { canManageProject, useProjectMembersQuery } from "@/features/projects"
import { m } from "@/paraglide/messages"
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
import type {
  BoardIssue,
  IssueFilterOption,
  IssueSortOption,
} from "../../domain/models/issue"
import {
  removeIssueFilter,
  removeIssueSort,
} from "../../domain/services/issue-query-options"
import {
  canCreateProjectIssues,
  canEditProjectIssues,
  findActiveProjectSprint,
  groupIssuesByStatus,
  orderIssueStatuses,
  reorderStatusIds,
  resolveIssueMoveTarget,
} from "../../domain/services/kanban-board"
import { canManageProjectSprints } from "../../domain/services/sprints"
import {
  loadProjectStatusOrder,
  saveProjectStatusOrder,
} from "../../infrastructure/storage/status-order.storage"
import {
  useIssueResolutionsQuery,
  useIssueStatusesQuery,
  useIssueTypesQuery,
  useProjectIssuesQuery,
  useProjectIssuesRealtimeSync,
  useProjectSprintsQuery,
  useUpdateIssueStatusMutation,
} from "../hooks/use-issues"
import { useKanbanSensors } from "../hooks/use-kanban-sensors"
import { ActiveIssueFilters } from "./ActiveIssueFilters"
import { ActiveSprintBanner } from "./ActiveSprintBanner"
import { BoardSettingsDialog } from "./BoardSettingsDialog"
import { CreateIssueDialog } from "./CreateIssueDialog"
import { IssueFilterDialog } from "./IssueFilterDialog"
import { IssueSortPopover } from "./IssueSortPopover"
import { KanbanColumn } from "./KanbanColumn"
import { KanbanIssueCardContent } from "./KanbanIssueCard"

export interface KanbanBoardViewProps {
  readonly organizationId: number
  readonly projectId: number
}

const KANBAN_DROP_ANIMATION: DropAnimation = {
  duration: 200,
  easing: "cubic-bezier(0.18, 0.67, 0.6, 1.22)",
  sideEffects: defaultDropAnimationSideEffects({
    styles: {
      active: {
        opacity: "0.35",
      },
    },
  }),
}

interface FeedbackBanner {
  readonly variant: "success" | "error"
  readonly message: string
}

function KanbanLoadingSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-busy="true"
      aria-label={m.kanban_loading()}
    >
      {[1, 2, 3].map((slot) => (
        <div
          key={slot}
          className="h-72 animate-pulse rounded-lg border border-border bg-card/60"
        />
      ))}
    </div>
  )
}

export function KanbanBoardView({
  organizationId,
  projectId,
}: KanbanBoardViewProps) {
  const userContext = useUserContext()
  const sensors = useKanbanSensors()

  const [sortOptions, setSortOptions] = React.useState<
    readonly IssueSortOption[]
  >([])
  const [filterOptions, setFilterOptions] = React.useState<
    readonly IssueFilterOption[]
  >([])
  const [filterDialogOpened, setFilterDialogOpened] = React.useState(false)
  const [activeDragIssue, setActiveDragIssue] =
    React.useState<BoardIssue | null>(null)
  const [feedback, setFeedback] = React.useState<FeedbackBanner | null>(null)
  const [statusOrderState, setStatusOrderState] = React.useState<{
    readonly projectId: number
    readonly ids: readonly number[]
  }>(() => ({
    projectId,
    ids: loadProjectStatusOrder(projectId),
  }))

  const statusOrderIds = React.useMemo(
    () =>
      statusOrderState.projectId === projectId
        ? statusOrderState.ids
        : loadProjectStatusOrder(projectId),
    [projectId, statusOrderState]
  )

  const shouldLoadFilterMetadata =
    filterDialogOpened ||
    filterOptions.some(
      (opt) => opt.field === "type" || opt.field === "resolution"
    )

  const statusesQuery = useIssueStatusesQuery(projectId)
  const sprintsQuery = useProjectSprintsQuery(projectId)
  const issuesQuery = useProjectIssuesQuery(
    projectId,
    sortOptions,
    filterOptions
  )
  const typesQuery = useIssueTypesQuery(projectId, shouldLoadFilterMetadata)
  const resolutionsQuery = useIssueResolutionsQuery(
    projectId,
    shouldLoadFilterMetadata
  )
  const projectMembersQuery = useProjectMembersQuery(projectId)
  const organizationMembersQuery = useOrganizationMembersQuery(organizationId)

  const updateStatusMutation = useUpdateIssueStatusMutation(
    projectId,
    sortOptions,
    filterOptions
  )

  useProjectIssuesRealtimeSync(projectId)

  const rawStatuses = React.useMemo(
    () => statusesQuery.data ?? [],
    [statusesQuery.data]
  )
  const statuses = React.useMemo(
    () => orderIssueStatuses(rawStatuses, statusOrderIds),
    [rawStatuses, statusOrderIds]
  )
  const issues = React.useMemo(() => issuesQuery.data ?? [], [issuesQuery.data])
  const projectMembers = React.useMemo(
    () => projectMembersQuery.data ?? [],
    [projectMembersQuery.data]
  )
  const activeSprint = React.useMemo(
    () => findActiveProjectSprint(sprintsQuery.data ?? []),
    [sprintsQuery.data]
  )

  const handleReorderStatuses = React.useCallback(
    (activeId: number, overId: number) => {
      const nextIds = reorderStatusIds(statuses, activeId, overId)
      saveProjectStatusOrder(projectId, nextIds)
      setStatusOrderState({ projectId, ids: nextIds })
    },
    [projectId, statuses]
  )

  const canMoveIssues = React.useMemo(() => {
    const currentUser = userContext?.user
    return canEditProjectIssues({
      projectMembers,
      currentUserId: currentUser?.id ?? null,
      currentUserRoles: currentUser?.roles,
      canManageOrganization: canManageOrganization(
        organizationMembersQuery.data ?? [],
        currentUser
      ),
    })
  }, [organizationMembersQuery.data, projectMembers, userContext?.user])

  const canCreateIssues = React.useMemo(() => {
    const currentUser = userContext?.user
    return canCreateProjectIssues({
      projectMembers,
      currentUserId: currentUser?.id ?? null,
      currentUserRoles: currentUser?.roles,
      canManageOrganization: canManageOrganization(
        organizationMembersQuery.data ?? [],
        currentUser
      ),
    })
  }, [organizationMembersQuery.data, projectMembers, userContext?.user])

  const canManageBoardMetadata = React.useMemo(() => {
    const currentUser = userContext?.user
    return canManageProject({
      projectMembers,
      currentUserId: currentUser?.id ?? null,
      currentUserRoles: currentUser?.roles,
      canManageOrganization: canManageOrganization(
        organizationMembersQuery.data ?? [],
        currentUser
      ),
    })
  }, [organizationMembersQuery.data, projectMembers, userContext?.user])

  const canManageBoardSprints = React.useMemo(() => {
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

  const columns = React.useMemo(
    () => groupIssuesByStatus(statuses, issues),
    [statuses, issues]
  )

  const entityLookup = React.useMemo(
    () => ({
      statuses,
      types: typesQuery.data ?? [],
      resolutions: resolutionsQuery.data ?? [],
      members: projectMembers,
    }),
    [statuses, typesQuery.data, resolutionsQuery.data, projectMembers]
  )

  const handleDragStart = (event: DragStartEvent) => {
    const issueIri = String(event.active.id)
    const found = issues.find((item) => item.iri === issueIri) ?? null
    setActiveDragIssue(found)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveDragIssue(null)

    const { active, over } = event
    if (!over) {
      return
    }

    const moveTarget = resolveIssueMoveTarget(
      issues,
      statuses,
      String(active.id),
      String(over.id)
    )
    if (!moveTarget) {
      return
    }

    setFeedback(null)
    const result = await updateStatusMutation.mutateAsync(moveTarget)

    if (result.ok) {
      setFeedback({
        variant: "success",
        message: m.kanban_status_update_success(),
      })
    } else if (result.error.kind === "forbidden") {
      setFeedback({
        variant: "error",
        message: m.kanban_status_update_forbidden(),
      })
    } else {
      setFeedback({
        variant: "error",
        message: result.error.message || m.kanban_status_update_error(),
      })
    }
  }

  const isLoading =
    (statusesQuery.isLoading && !statusesQuery.data) ||
    (issuesQuery.isLoading && !issuesQuery.data)
  const hasError = statusesQuery.isError || issuesQuery.isError

  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
      <PageHeader
        title={m.kanban_page_title()}
        description={m.kanban_page_description()}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canCreateIssues && (
              <CreateIssueDialog
                organizationId={organizationId}
                projectId={projectId}
                onCreated={(issue) =>
                  setFeedback({
                    variant: "success",
                    message: m.issue_create_success({ key: issue.key }),
                  })
                }
              />
            )}
            {(canManageBoardMetadata || canManageBoardSprints) && (
              <BoardSettingsDialog
                projectId={projectId}
                orderedStatuses={statuses}
                onReorderStatuses={handleReorderStatuses}
                canManageMetadata={canManageBoardMetadata}
                canManageSprints={canManageBoardSprints}
              />
            )}
          </div>
        }
      />

      {activeSprint && <ActiveSprintBanner sprint={activeSprint} />}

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

      <section className="space-y-6 rounded-xl border border-border bg-card p-4 text-card-foreground">
        <div className="flex flex-wrap items-start gap-3">
          <IssueFilterDialog
            filterOptions={filterOptions}
            onApplyFilters={setFilterOptions}
            entityLookup={entityLookup}
            isLoadingEntities={
              statusesQuery.isLoading ||
              typesQuery.isLoading ||
              resolutionsQuery.isLoading
            }
            onOpenChange={(open) => {
              if (open) {
                setFilterDialogOpened(true)
              }
            }}
          />
          <IssueSortPopover
            sortOptions={sortOptions}
            onChangeSortOptions={setSortOptions}
          />
          <ActiveIssueFilters
            filterOptions={filterOptions}
            sortOptions={sortOptions}
            entityLookup={entityLookup}
            onRemoveFilter={(index) =>
              setFilterOptions((prev) => removeIssueFilter(prev, index))
            }
            onRemoveSort={(index) =>
              setSortOptions((prev) => removeIssueSort(prev, index))
            }
            onClearAll={() => {
              setFilterOptions([])
              setSortOptions([])
            }}
          />
        </div>

        {isLoading ? (
          <KanbanLoadingSkeleton />
        ) : hasError ? (
          <Card className="mx-auto max-w-lg text-center" role="alert">
            <CardHeader>
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertTriangle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold tracking-tight">
                {m.kanban_load_error_title()}
              </h2>
              <CardDescription>
                {m.kanban_load_error_description()}
              </CardDescription>
            </CardHeader>
            <CardContent />
            <CardFooter className="flex justify-center">
              <Button
                type="button"
                onClick={() => {
                  void statusesQuery.refetch()
                  void issuesQuery.refetch()
                }}
                disabled={statusesQuery.isFetching || issuesQuery.isFetching}
              >
                {statusesQuery.isFetching || issuesQuery.isFetching ? (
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
        ) : columns.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            {m.kanban_empty_statuses()}
          </div>
        ) : (
          <TooltipProvider>
            <DndContext
              sensors={sensors}
              onDragStart={handleDragStart}
              onDragEnd={(event) => void handleDragEnd(event)}
              onDragCancel={() => setActiveDragIssue(null)}
            >
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {columns.map((column) => (
                  <KanbanColumn
                    key={column.status.iri}
                    organizationId={organizationId}
                    projectId={projectId}
                    column={column}
                    canMoveIssues={canMoveIssues}
                  />
                ))}
              </div>
              <DragOverlay dropAnimation={KANBAN_DROP_ANIMATION}>
                {activeDragIssue ? (
                  <KanbanIssueCardContent issue={activeDragIssue} isOverlay />
                ) : null}
              </DragOverlay>
            </DndContext>
          </TooltipProvider>
        )}
      </section>
    </div>
  )
}
