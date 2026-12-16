import * as React from "react"
import { Loader2, PlusIcon } from "lucide-react"
import { useUserContext } from "@/features/authentication"
import {
  canManageOrganization,
  useOrganizationMembersQuery,
} from "@/features/organizations"
import { useProjectMembersQuery } from "@/features/projects"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/ui"
import type { BoardIssue } from "../../domain/models/issue"
import { canCreateProjectIssues } from "../../domain/services/kanban-board"
import {
  useCreateIssueMutation,
  useIssueStatusesQuery,
  useIssueTypesQuery,
} from "../hooks/use-issues"
import { CreateIssueForm } from "./CreateIssueForm"

export interface CreateIssueDialogProps {
  readonly organizationId: number
  readonly projectId: number
  readonly requireCreatePermission?: boolean
  readonly compact?: boolean
  readonly fullWidth?: boolean
  readonly trigger?: React.ReactElement
  readonly onCreated?: (issue: BoardIssue) => void
}

function CreateIssueDialogInner({
  projectId,
  compact = false,
  fullWidth = false,
  trigger,
  onCreated,
}: Omit<CreateIssueDialogProps, "organizationId" | "requireCreatePermission">) {
  const [isOpen, setIsOpen] = React.useState(false)

  const statusesQuery = useIssueStatusesQuery(projectId, isOpen)
  const typesQuery = useIssueTypesQuery(projectId, isOpen)
  const createIssueMutation = useCreateIssueMutation(projectId)

  const statuses = statusesQuery.data ?? []
  const types = typesQuery.data ?? []
  const isLoading =
    (statusesQuery.isLoading && !statusesQuery.data) ||
    (typesQuery.isLoading && !typesQuery.data)
  const hasMetadata = statuses.length > 0 && types.length > 0

  const defaultTrigger = compact ? (
    <Button
      type="button"
      size="icon-sm"
      aria-label={m.issue_create_button()}
      title={m.issue_create_button()}
    >
      <PlusIcon className="size-4" aria-hidden="true" />
    </Button>
  ) : (
    <Button type="button" className={cn(fullWidth && "w-full")}>
      <PlusIcon className="size-4" aria-hidden="true" />
      <span>{m.issue_create_button()}</span>
    </Button>
  )

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger render={trigger ?? defaultTrigger} />

      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]"
        closeLabel={m.common_close()}
      >
        <DialogHeader>
          <DialogTitle>{m.issue_create_dialog_title()}</DialogTitle>
          <DialogDescription>
            {m.issue_create_dialog_description()}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>{m.issue_create_loading()}</span>
          </div>
        ) : !hasMetadata ? (
          <div
            role="status"
            className="rounded-lg border border-border bg-muted/40 p-4 text-center text-sm text-muted-foreground"
          >
            {m.issue_create_missing_metadata()}
          </div>
        ) : (
          <CreateIssueForm
            projectId={projectId}
            statuses={statuses}
            types={types}
            onSubmitIssue={(command) =>
              createIssueMutation.mutateAsync(command)
            }
            onCreated={(issue) => {
              setIsOpen(false)
              onCreated?.(issue)
            }}
            onCancel={() => setIsOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function PermissionGatedCreateIssueDialog({
  organizationId,
  projectId,
  ...rest
}: Omit<CreateIssueDialogProps, "requireCreatePermission">) {
  const userContext = useUserContext()
  const projectMembersQuery = useProjectMembersQuery(projectId)
  const organizationMembersQuery = useOrganizationMembersQuery(organizationId)

  const canCreate = React.useMemo(() => {
    const currentUser = userContext?.user
    return canCreateProjectIssues({
      projectMembers: projectMembersQuery.data ?? [],
      currentUserId: currentUser?.id ?? null,
      currentUserRoles: currentUser?.roles,
      canManageOrganization: canManageOrganization(
        organizationMembersQuery.data ?? [],
        currentUser
      ),
    })
  }, [
    organizationMembersQuery.data,
    projectMembersQuery.data,
    userContext?.user,
  ])

  if (!canCreate) {
    return null
  }

  return <CreateIssueDialogInner projectId={projectId} {...rest} />
}

export function CreateIssueDialog({
  organizationId,
  projectId,
  requireCreatePermission = false,
  ...rest
}: CreateIssueDialogProps) {
  if (requireCreatePermission) {
    return (
      <PermissionGatedCreateIssueDialog
        organizationId={organizationId}
        projectId={projectId}
        {...rest}
      />
    )
  }

  return <CreateIssueDialogInner projectId={projectId} {...rest} />
}
