import * as React from "react"
import { useDroppable } from "@dnd-kit/core"
import { MoreVertical, Trash2 } from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  FormattedDateTime,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui"
import type {
  IssueResolution,
  IssueStatus,
  ProjectSprint,
  SprintStatus,
} from "../../../domain/models/issue"
import {
  canActivateSprintStatus,
  canAssignIssuesToSprint,
} from "../../../domain/services/sprints"
import { useUpdateProjectSprintStatusMutation } from "../../hooks/use-sprints"
import { formatSprintStatusLabel } from "../../issue-labels"
import { ArchiveSprintDialog } from "./ArchiveSprintDialog"
import { SprintBacklog } from "./SprintBacklog"
import { getSprintAssignmentDropId } from "./sprint-assignment-dnd"

export interface SprintFeedback {
  readonly variant: "success" | "error"
  readonly message: string
}

export interface SprintAccordionItemProps {
  readonly organizationId: number
  readonly projectId: number
  readonly sprint: ProjectSprint
  readonly hasActiveSprint: boolean
  readonly canManageSprints: boolean
  readonly statuses: readonly IssueStatus[]
  readonly resolutions: readonly IssueResolution[]
  readonly onFeedback: (feedback: SprintFeedback) => void
}

function getStatusBadgeVariant(
  sprint: ProjectSprint
): "default" | "secondary" | "outline" {
  if (sprint.isArchived) {
    return "outline"
  }
  if (sprint.status === "started") {
    return "default"
  }
  return "secondary"
}

export function SprintAccordionItem({
  organizationId,
  projectId,
  sprint,
  hasActiveSprint,
  canManageSprints,
  statuses,
  resolutions,
  onFeedback,
}: SprintAccordionItemProps) {
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = React.useState(false)
  const updateStatusMutation = useUpdateProjectSprintStatusMutation(projectId)

  const canActivate = canActivateSprintStatus(sprint, hasActiveSprint)
  const showControls = canManageSprints && !sprint.isArchived
  const canAcceptIssueAssignments =
    canManageSprints && canAssignIssuesToSprint(sprint)
  const { setNodeRef: setDropNodeRef, isOver } = useDroppable({
    id: getSprintAssignmentDropId(sprint.id),
    disabled: !canAcceptIssueAssignments,
  })

  const handleStatusChange = async (nextStatus: SprintStatus | null) => {
    if (!nextStatus || nextStatus === sprint.status) {
      return
    }

    const result = await updateStatusMutation.mutateAsync({
      sprintId: sprint.id,
      status: nextStatus,
    })

    if (result.ok) {
      onFeedback({
        variant: "success",
        message: m.sprints_status_updated_success(),
      })
    } else {
      onFeedback({
        variant: "error",
        message: result.error.message || m.sprints_status_update_error(),
      })
    }
  }

  return (
    <>
      <AccordionItem
        ref={setDropNodeRef}
        value={String(sprint.id)}
        data-testid={`sprint-item-${sprint.id}`}
        data-sprint-drop-target={sprint.id}
        data-drop-enabled={canAcceptIssueAssignments}
        className={cn(
          "w-full rounded-lg border border-l-4 border-border border-l-primary bg-secondary/40 px-4 transition-shadow last:border-b",
          isOver &&
            "relative z-10 overflow-visible border-primary ring-2 ring-primary ring-inset"
        )}
      >
        <AccordionTrigger className="py-3 hover:no-underline">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base font-semibold text-foreground">
              {sprint.name}
            </h3>
            <Badge variant={getStatusBadgeVariant(sprint)}>
              {sprint.isArchived
                ? m.sprints_status_archived()
                : formatSprintStatusLabel(sprint.status)}
            </Badge>
          </div>
        </AccordionTrigger>

        <AccordionContent className="space-y-4">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="space-y-1.5">
              {sprint.goal && (
                <p className="text-sm text-foreground">{sprint.goal}</p>
              )}

              {(sprint.startDate || sprint.endDate) && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  {sprint.startDate && (
                    <FormattedDateTime value={sprint.startDate} />
                  )}
                  {sprint.startDate && sprint.endDate && (
                    <span aria-hidden="true">–</span>
                  )}
                  {sprint.endDate && (
                    <FormattedDateTime value={sprint.endDate} />
                  )}
                </div>
              )}

              {(sprint.createdAt || sprint.updatedAt) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {sprint.createdAt && (
                    <span>
                      {m.sprints_created_at_prefix()}{" "}
                      <FormattedDateTime value={sprint.createdAt} />
                    </span>
                  )}
                  {sprint.updatedAt && (
                    <span>
                      {m.sprints_updated_at_prefix()}{" "}
                      <FormattedDateTime value={sprint.updatedAt} />
                    </span>
                  )}
                </div>
              )}
            </div>

            {showControls && (
              <div className="flex items-center gap-2">
                <div className="min-w-44">
                  <Select<SprintStatus>
                    value={sprint.status}
                    onValueChange={(value) => void handleStatusChange(value)}
                    disabled={updateStatusMutation.isPending}
                  >
                    <SelectTrigger
                      className="w-full bg-background"
                      aria-label={m.sprints_status_select_aria()}
                    >
                      <SelectValue>
                        {formatSprintStatusLabel(sprint.status)}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="created">
                        {formatSprintStatusLabel("created")}
                      </SelectItem>
                      <SelectItem value="started" disabled={!canActivate}>
                        {formatSprintStatusLabel("started")}
                      </SelectItem>
                      <SelectItem value="completed">
                        {formatSprintStatusLabel("completed")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="rounded-full"
                        aria-label={m.sprints_actions_menu_aria()}
                      />
                    }
                  >
                    <MoreVertical className="size-4" aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => setIsArchiveDialogOpen(true)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                      <span>{m.sprints_delete_action()}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>

          <SprintBacklog
            organizationId={organizationId}
            projectId={projectId}
            sprint={sprint}
            canManageSprints={canManageSprints}
            statuses={statuses}
            resolutions={resolutions}
          />
        </AccordionContent>
      </AccordionItem>

      {showControls && (
        <ArchiveSprintDialog
          projectId={projectId}
          sprintId={sprint.id}
          sprintName={sprint.name}
          open={isArchiveDialogOpen}
          onOpenChange={setIsArchiveDialogOpen}
          onArchived={() =>
            onFeedback({
              variant: "success",
              message: m.sprints_delete_success(),
            })
          }
          onError={(message) =>
            onFeedback({
              variant: "error",
              message,
            })
          }
        />
      )}
    </>
  )
}
