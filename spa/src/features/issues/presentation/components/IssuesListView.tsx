import * as React from "react"
import {
  DndContext,
  DragOverlay,
  defaultDropAnimationSideEffects,
  pointerWithin,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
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
  ISSUE_LIST_ROOT_DROP_ID,
  type IssueRowDropZone,
  orderIssuesByIds,
  reorderIssueIdsRelative,
  resolveIssueReparentTarget,
  resolveIssueRowDropZone,
} from "../../domain/services/issue-list-tree"
import {
  loadProjectIssueOrder,
  saveProjectIssueOrder,
} from "../../infrastructure/storage/issue-order.storage"
import {
  removeIssueFilter,
  removeIssueSort,
} from "../../domain/services/issue-query-options"
import {
  canCreateProjectIssues,
  canEditProjectIssues,
  findActiveProjectSprint,
} from "../../domain/services/kanban-board"
import {
  useIssueResolutionsQuery,
  useIssueStatusesQuery,
  useIssueTypesQuery,
  useProjectIssuesQuery,
  useProjectIssuesRealtimeSync,
  useProjectSprintsQuery,
  useReparentIssueMutation,
} from "../hooks/use-issues"
import { useKanbanSensors } from "../hooks/use-kanban-sensors"
import { ActiveIssueFilters } from "./ActiveIssueFilters"
import { ActiveSprintBanner } from "./ActiveSprintBanner"
import { CreateIssueDialog } from "./CreateIssueDialog"
import { IssueFilterDialog } from "./IssueFilterDialog"
import { IssueListDragOverlayRow } from "./IssueListRow"
import { IssueSortPopover } from "./IssueSortPopover"
import { IssuesListTable } from "./IssuesListTable"

export interface IssuesListViewProps {
  readonly organizationId: number
  readonly projectId: number
}

const LIST_DROP_ANIMATION: DropAnimation = {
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

interface FeedbackBanner {
  readonly variant: "success" | "error"
  readonly message: string
}

function getPointerClientY(
  activatorEvent: Event,
  deltaY: number
): number | null {
  if (
    "clientY" in activatorEvent &&
    typeof activatorEvent.clientY === "number"
  ) {
    return activatorEvent.clientY + deltaY
  }
  if (
    "touches" in activatorEvent &&
    Array.isArray(activatorEvent.touches) &&
    activatorEvent.touches[0] &&
    typeof activatorEvent.touches[0].clientY === "number"
  ) {
    return activatorEvent.touches[0].clientY + deltaY
  }
  return null
}

function IssuesListLoadingSkeleton() {
  return (
    <div
      className="space-y-2 rounded-xl border border-border p-4"
      aria-busy="true"
      aria-label={m.issues_list_loading()}
    >
      <div className="h-9 animate-pulse rounded bg-muted" />
      {[1, 2, 3, 4, 5].map((slot) => (
        <div key={slot} className="h-11 animate-pulse rounded bg-card/70" />
      ))}
    </div>
  )
}

export function IssuesListView({
  organizationId,
  projectId,
}: IssuesListViewProps) {
  const userContext = useUserContext()
  const sensors = useKanbanSensors()

  const [sortOptions, setSortOptions] = React.useState<
    readonly IssueSortOption[]
  >([])
  const [filterOptions, setFilterOptions] = React.useState<
    readonly IssueFilterOption[]
  >([])
  const [filterDialogOpened, setFilterDialogOpened] = React.useState(false)
  const [expandedIssueIds, setExpandedIssueIds] = React.useState<
    ReadonlySet<number>
  >(() => new Set())
  const [activeDragIssue, setActiveDragIssue] =
    React.useState<BoardIssue | null>(null)
  const [activeDropZone, setActiveDropZone] = React.useState<{
    readonly overId: string
    readonly zone: IssueRowDropZone
  } | null>(null)
  const [feedback, setFeedback] = React.useState<FeedbackBanner | null>(null)
  const [customOrderState, setCustomOrderState] = React.useState<{
    readonly projectId: number
    readonly ids: readonly number[]
  }>(() => ({
    projectId,
    ids: loadProjectIssueOrder(projectId),
  }))

  const customOrderIds = React.useMemo(
    () =>
      customOrderState.projectId === projectId
        ? customOrderState.ids
        : loadProjectIssueOrder(projectId),
    [projectId, customOrderState]
  )

  const shouldLoadTypes =
    filterDialogOpened || filterOptions.some((opt) => opt.field === "type")

  const statusesQuery = useIssueStatusesQuery(projectId)
  const resolutionsQuery = useIssueResolutionsQuery(projectId)
  const sprintsQuery = useProjectSprintsQuery(projectId)
  const issuesQuery = useProjectIssuesQuery(
    projectId,
    sortOptions,
    filterOptions
  )
  const typesQuery = useIssueTypesQuery(projectId, shouldLoadTypes)
  const projectMembersQuery = useProjectMembersQuery(projectId)
  const organizationMembersQuery = useOrganizationMembersQuery(organizationId)

  const reparentMutation = useReparentIssueMutation(
    projectId,
    sortOptions,
    filterOptions
  )

  useProjectIssuesRealtimeSync(projectId)

  const statuses = React.useMemo(
    () => statusesQuery.data ?? [],
    [statusesQuery.data]
  )
  const resolutions = React.useMemo(
    () => resolutionsQuery.data ?? [],
    [resolutionsQuery.data]
  )
  const rawIssues = React.useMemo(
    () => issuesQuery.data ?? [],
    [issuesQuery.data]
  )
  const hasActiveSort = sortOptions.length > 0
  const allowReorder = !hasActiveSort
  const issues = React.useMemo(
    () =>
      hasActiveSort ? rawIssues : orderIssuesByIds(rawIssues, customOrderIds),
    [hasActiveSort, rawIssues, customOrderIds]
  )
  const projectMembers = React.useMemo(
    () => projectMembersQuery.data ?? [],
    [projectMembersQuery.data]
  )
  const activeSprint = React.useMemo(
    () => findActiveProjectSprint(sprintsQuery.data ?? []),
    [sprintsQuery.data]
  )

  const canEditIssues = React.useMemo(() => {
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

  const entityLookup = React.useMemo(
    () => ({
      statuses,
      types: typesQuery.data ?? [],
      resolutions,
      members: projectMembers,
    }),
    [statuses, typesQuery.data, resolutions, projectMembers]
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

  const handleDragStart = (event: DragStartEvent) => {
    const issueIri = String(event.active.id)
    const found = issues.find((item) => item.iri === issueIri) ?? null
    setActiveDragIssue(found)
    setActiveDropZone(null)
  }

  const updateDropZoneFromEvent = (event: DragMoveEvent | DragOverEvent) => {
    const { active, over, activatorEvent, delta } = event
    if (!over) {
      setActiveDropZone(null)
      return
    }

    const activeId = String(active.id)
    const overId = String(over.id)
    if (overId === ISSUE_LIST_ROOT_DROP_ID || overId === activeId) {
      setActiveDropZone(null)
      return
    }

    const activeIssue = issues.find((item) => item.iri === activeId)
    const overIssue = issues.find((item) => item.iri === overId)
    const allowRowReorder =
      allowReorder &&
      activeIssue !== undefined &&
      overIssue !== undefined &&
      activeIssue.parentIssueIri === overIssue.parentIssueIri

    const zone = resolveIssueRowDropZone({
      pointerY: getPointerClientY(activatorEvent, delta.y),
      rectTop: over.rect.top,
      rectHeight: over.rect.height,
      allowReorder: allowRowReorder,
      allowReparent: canEditIssues,
    })

    if (!zone) {
      setActiveDropZone(null)
      return
    }

    setActiveDropZone((prev) =>
      prev?.overId === overId && prev.zone === zone ? prev : { overId, zone }
    )
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const currentDropZone = activeDropZone
    setActiveDragIssue(null)
    setActiveDropZone(null)

    const { active, over, activatorEvent, delta } = event
    if (!over) {
      return
    }

    const activeId = String(active.id)
    const overId = String(over.id)

    if (overId !== ISSUE_LIST_ROOT_DROP_ID) {
      const activeIssue = issues.find((item) => item.iri === activeId)
      const overIssue = issues.find((item) => item.iri === overId)
      const allowRowReorder =
        allowReorder &&
        activeIssue !== undefined &&
        overIssue !== undefined &&
        activeIssue.parentIssueIri === overIssue.parentIssueIri

      const resolvedZone =
        currentDropZone?.overId === overId
          ? currentDropZone.zone
          : resolveIssueRowDropZone({
              pointerY: getPointerClientY(activatorEvent, delta.y),
              rectTop: over.rect.top,
              rectHeight: over.rect.height,
              allowReorder: allowRowReorder,
              allowReparent: canEditIssues,
            })

      if (
        allowRowReorder &&
        activeIssue &&
        overIssue &&
        activeIssue.id !== overIssue.id &&
        (resolvedZone === "before" || resolvedZone === "after")
      ) {
        const nextIds = reorderIssueIdsRelative(
          issues,
          activeIssue.id,
          overIssue.id,
          resolvedZone
        )
        saveProjectIssueOrder(projectId, nextIds)
        setCustomOrderState({ projectId, ids: nextIds })
        return
      }
    }

    if (!canEditIssues) {
      return
    }

    const reparentTarget = resolveIssueReparentTarget(issues, activeId, overId)
    if (!reparentTarget) {
      return
    }

    if (reparentTarget.targetParentIssueId !== null) {
      const targetParentId = reparentTarget.targetParentIssueId
      setExpandedIssueIds((prev) => {
        if (prev.has(targetParentId)) {
          return prev
        }
        const next = new Set(prev)
        next.add(targetParentId)
        return next
      })
    }

    setFeedback(null)
    const result = await reparentMutation.mutateAsync({
      issueId: reparentTarget.issueId,
      targetParentIri: reparentTarget.targetParentIri,
    })

    if (result.ok) {
      setFeedback({
        variant: "success",
        message:
          reparentTarget.targetParentIri === null
            ? m.issues_list_reparent_promoted_success()
            : m.issues_list_reparent_success(),
      })
    } else if (result.error.kind === "forbidden") {
      setFeedback({
        variant: "error",
        message: m.issues_list_reparent_forbidden(),
      })
    } else {
      setFeedback({
        variant: "error",
        message: result.error.message || m.issues_list_reparent_error(),
      })
    }
  }

  const activeDragStatusLabel = React.useMemo(() => {
    if (!activeDragIssue) {
      return null
    }
    return (
      statuses.find((status) => status.iri === activeDragIssue.statusIri)
        ?.value ?? null
    )
  }, [activeDragIssue, statuses])

  const isLoading = issuesQuery.isLoading && !issuesQuery.data
  const hasError = issuesQuery.isError

  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
      <PageHeader
        title={m.issues_list_page_title()}
        description={m.issues_list_page_description()}
        actions={
          canCreateIssues ? (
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
          ) : undefined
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
          <IssuesListLoadingSkeleton />
        ) : hasError ? (
          <Card className="mx-auto max-w-lg text-center" role="alert">
            <CardHeader>
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertTriangle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold tracking-tight">
                {m.issues_list_load_error_title()}
              </h2>
              <CardDescription>
                {m.issues_list_load_error_description()}
              </CardDescription>
            </CardHeader>
            <CardContent />
            <CardFooter className="flex justify-center">
              <Button
                type="button"
                onClick={() => {
                  void issuesQuery.refetch()
                  void statusesQuery.refetch()
                  void resolutionsQuery.refetch()
                }}
                disabled={issuesQuery.isFetching}
              >
                {issuesQuery.isFetching ? (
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
          <TooltipProvider>
            <DndContext
              sensors={sensors}
              collisionDetection={pointerWithin}
              onDragStart={handleDragStart}
              onDragMove={updateDropZoneFromEvent}
              onDragOver={updateDropZoneFromEvent}
              onDragEnd={(event) => void handleDragEnd(event)}
              onDragCancel={() => {
                setActiveDragIssue(null)
                setActiveDropZone(null)
              }}
            >
              <IssuesListTable
                organizationId={organizationId}
                projectId={projectId}
                issues={issues}
                statuses={statuses}
                resolutions={resolutions}
                expandedIssueIds={expandedIssueIds}
                onToggleExpand={handleToggleExpand}
                canEdit={canEditIssues}
                allowReorder={allowReorder}
                activeDropZone={activeDropZone}
                activeDragIssue={activeDragIssue}
                tableContainerClassName="bg-background"
              />
              <DragOverlay dropAnimation={LIST_DROP_ANIMATION}>
                {activeDragIssue ? (
                  <IssueListDragOverlayRow
                    issue={activeDragIssue}
                    statusLabel={activeDragStatusLabel}
                  />
                ) : null}
              </DragOverlay>
            </DndContext>
          </TooltipProvider>
        )}
      </section>
    </div>
  )
}
