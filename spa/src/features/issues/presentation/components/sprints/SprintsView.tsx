import * as React from "react"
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
import { canManageProjectSprints } from "../../../domain/services/sprints"
import {
  useIssueResolutionsQuery,
  useIssueStatusesQuery,
  useProjectIssuesRealtimeSync,
  useProjectSprintsQuery,
} from "../../hooks/use-issues"
import { CreateSprintDialog } from "./CreateSprintDialog"
import { ProductBacklog } from "./ProductBacklog"
import type { SprintFeedback } from "./SprintAccordionItem"
import { SprintsList } from "./SprintsList"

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

export function SprintsView({ organizationId, projectId }: SprintsViewProps) {
  const userContext = useUserContext()
  const [feedback, setFeedback] = React.useState<SprintFeedback | null>(null)

  const sprintsQuery = useProjectSprintsQuery(projectId)
  const statusesQuery = useIssueStatusesQuery(projectId)
  const resolutionsQuery = useIssueResolutionsQuery(projectId)
  const projectMembersQuery = useProjectMembersQuery(projectId)
  const organizationMembersQuery = useOrganizationMembersQuery(organizationId)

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
          />
        </div>
      </div>
    </TooltipProvider>
  )
}
