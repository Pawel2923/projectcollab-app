import * as React from "react"
import { Loader2, Settings2 } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/ui"
import type { IssueStatus } from "../../domain/models/issue"
import {
  issueStatusNameSchema,
  issueTypeNameSchema,
} from "../../application/validation/issue-metadata-item.schema"
import {
  useCreateIssueStatusMutation,
  useCreateIssueTypeMutation,
  useCreateProjectSprintMutation,
  useDeleteIssueStatusMutation,
  useDeleteIssueTypeMutation,
  useIssueStatusesQuery,
  useIssueTypesQuery,
  useProjectSprintsQuery,
  useSetActiveProjectSprintMutation,
  useUpdateIssueStatusLabelMutation,
  useUpdateIssueTypeLabelMutation,
} from "../hooks/use-issues"
import { BoardMetadataTab } from "./BoardMetadataTab"
import { BoardSprintsTab } from "./BoardSprintsTab"

export interface BoardSettingsDialogProps {
  readonly projectId: number
  readonly orderedStatuses?: readonly IssueStatus[]
  readonly onReorderStatuses?: (activeId: number, overId: number) => void
  readonly canManageMetadata?: boolean
  readonly canManageSprints?: boolean
}

export function BoardSettingsDialog({
  projectId,
  orderedStatuses,
  onReorderStatuses,
  canManageMetadata = true,
  canManageSprints = true,
}: BoardSettingsDialogProps) {
  const defaultTab = canManageMetadata ? "statuses" : "sprints"
  const [isOpen, setIsOpen] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState(defaultTab)

  const effectiveTab =
    activeTab === "sprints" && !canManageSprints
      ? "statuses"
      : activeTab !== "sprints" && !canManageMetadata
        ? "sprints"
        : activeTab

  const visibleTabCount =
    (canManageMetadata ? 2 : 0) + (canManageSprints ? 1 : 0)
  const tabsGridClass =
    visibleTabCount === 3
      ? "grid-cols-3"
      : visibleTabCount === 2
        ? "grid-cols-2"
        : "grid-cols-1"

  const statusesQuery = useIssueStatusesQuery(
    projectId,
    isOpen && canManageMetadata
  )
  const typesQuery = useIssueTypesQuery(projectId, isOpen && canManageMetadata)
  const sprintsQuery = useProjectSprintsQuery(
    projectId,
    isOpen && canManageSprints
  )

  const createStatusMutation = useCreateIssueStatusMutation(projectId)
  const updateStatusMutation = useUpdateIssueStatusLabelMutation(projectId)
  const deleteStatusMutation = useDeleteIssueStatusMutation(projectId)

  const createTypeMutation = useCreateIssueTypeMutation(projectId)
  const updateTypeMutation = useUpdateIssueTypeLabelMutation(projectId)
  const deleteTypeMutation = useDeleteIssueTypeMutation(projectId)

  const createSprintMutation = useCreateProjectSprintMutation(projectId)
  const setActiveSprintMutation = useSetActiveProjectSprintMutation(projectId)

  const isLoading =
    statusesQuery.isLoading || typesQuery.isLoading || sprintsQuery.isLoading

  const isStatusBusy =
    createStatusMutation.isPending ||
    updateStatusMutation.isPending ||
    deleteStatusMutation.isPending

  const isTypeBusy =
    createTypeMutation.isPending ||
    updateTypeMutation.isPending ||
    deleteTypeMutation.isPending

  const isSprintBusy =
    createSprintMutation.isPending || setActiveSprintMutation.isPending

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            className="border border-border bg-background"
          >
            <Settings2 className="size-4" aria-hidden="true" />
            <span>{m.board_settings_button()}</span>
          </Button>
        }
      />

      <DialogContent className="sm:max-w-[700px]" closeLabel={m.common_close()}>
        <DialogHeader>
          <DialogTitle>{m.board_settings_dialog_title()}</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>{m.board_settings_loading()}</span>
          </div>
        ) : (
          <Tabs
            value={effectiveTab}
            onValueChange={(value) => {
              if (typeof value === "string") {
                setActiveTab(value)
              }
            }}
          >
            <TabsList className={`grid w-full ${tabsGridClass}`}>
              {canManageMetadata && (
                <TabsTrigger value="statuses">
                  {m.board_settings_tab_statuses()}
                </TabsTrigger>
              )}
              {canManageMetadata && (
                <TabsTrigger value="types">
                  {m.board_settings_tab_types()}
                </TabsTrigger>
              )}
              {canManageSprints && (
                <TabsTrigger value="sprints">
                  {m.board_settings_tab_sprints()}
                </TabsTrigger>
              )}
            </TabsList>

            {canManageMetadata && (
              <TabsContent value="statuses">
                <BoardMetadataTab
                  items={orderedStatuses ?? statusesQuery.data ?? []}
                  schema={issueStatusNameSchema}
                  isBusy={isStatusBusy}
                  labels={{
                    addHeading: m.board_settings_status_add_heading(),
                    placeholder: m.board_settings_status_placeholder(),
                    existingHeading: m.board_settings_status_existing_heading(),
                    emptyMessage: m.board_settings_status_empty(),
                    addAriaLabel: m.board_settings_status_add_aria(),
                    editAriaLabel: (name) =>
                      m.board_settings_status_edit_aria({ name }),
                    deleteAriaLabel: (name) =>
                      m.board_settings_status_delete_aria({ name }),
                    dragAriaLabel: (name) =>
                      m.board_settings_status_drag_aria({ name }),
                    dragHint: m.board_settings_status_drag_hint(),
                    genericError: m.board_settings_status_error(),
                  }}
                  onAdd={(value) =>
                    createStatusMutation.mutateAsync({ projectId, value })
                  }
                  onUpdate={(statusId, value) =>
                    updateStatusMutation.mutateAsync({ statusId, value })
                  }
                  onDelete={(statusId) =>
                    deleteStatusMutation.mutateAsync(statusId)
                  }
                  onReorder={onReorderStatuses}
                />
              </TabsContent>
            )}

            {canManageMetadata && (
              <TabsContent value="types">
                <BoardMetadataTab
                  items={typesQuery.data ?? []}
                  schema={issueTypeNameSchema}
                  isBusy={isTypeBusy}
                  labels={{
                    addHeading: m.board_settings_type_add_heading(),
                    placeholder: m.board_settings_type_placeholder(),
                    existingHeading: m.board_settings_type_existing_heading(),
                    emptyMessage: m.board_settings_type_empty(),
                    addAriaLabel: m.board_settings_type_add_aria(),
                    editAriaLabel: (name) =>
                      m.board_settings_type_edit_aria({ name }),
                    deleteAriaLabel: (name) =>
                      m.board_settings_type_delete_aria({ name }),
                    genericError: m.board_settings_type_error(),
                  }}
                  onAdd={(value) =>
                    createTypeMutation.mutateAsync({ projectId, value })
                  }
                  onUpdate={(typeId, value) =>
                    updateTypeMutation.mutateAsync({ typeId, value })
                  }
                  onDelete={(typeId) => deleteTypeMutation.mutateAsync(typeId)}
                />
              </TabsContent>
            )}

            {canManageSprints && (
              <TabsContent value="sprints">
                <BoardSprintsTab
                  sprints={sprintsQuery.data ?? []}
                  isBusy={isSprintBusy}
                  onCreateSprint={(input) =>
                    createSprintMutation.mutateAsync({
                      projectId,
                      name: input.name,
                      goal: input.goal,
                      startDate: input.startDate,
                      endDate: input.endDate,
                    })
                  }
                  onSelectActiveSprint={(targetSprintId) =>
                    setActiveSprintMutation.mutateAsync({
                      targetSprintId,
                      existingSprints: sprintsQuery.data ?? [],
                    })
                  }
                />
              </TabsContent>
            )}
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  )
}
