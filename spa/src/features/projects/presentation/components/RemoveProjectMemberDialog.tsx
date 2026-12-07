import * as React from "react"
import { Loader2Icon } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
} from "@/shared/ui"
import type { ProjectMember } from "../../domain/models/project"
import { useRemoveProjectMemberMutation } from "../hooks/use-projects"

export interface RemoveProjectMemberDialogProps {
  readonly organizationId: number
  readonly projectId: number
  readonly member: ProjectMember | null
  readonly onOpenChange: (open: boolean) => void
  readonly onRemoved?: () => void
}

export function RemoveProjectMemberDialog({
  organizationId,
  projectId,
  member,
  onOpenChange,
  onRemoved,
}: RemoveProjectMemberDialogProps) {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const removeMutation = useRemoveProjectMemberMutation()
  const open = member !== null

  const handleOpenChange = (nextOpen: boolean) => {
    if (removeMutation.isPending) {
      return
    }
    if (!nextOpen) {
      setErrorMessage(null)
    }
    onOpenChange(nextOpen)
  }

  const handleConfirm = async () => {
    if (!member) {
      return
    }
    setErrorMessage(null)
    try {
      const result = await removeMutation.mutateAsync({
        organizationId,
        projectId,
        memberId: member.id,
      })
      if (!result.ok) {
        setErrorMessage(
          result.error.kind === "forbidden"
            ? m.project_settings_remove_member_forbidden()
            : m.project_settings_remove_member_error()
        )
        return
      }

      handleOpenChange(false)
      onRemoved?.()
    } catch {
      setErrorMessage(m.project_settings_remove_member_error())
    }
  }

  const memberName = member?.member.username || member?.member.email

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.project_settings_remove_member_title()}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {m.project_settings_remove_member_description()}{" "}
            {memberName && <strong>{memberName}</strong>}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={removeMutation.isPending}>
            {m.project_settings_remove_member_cancel()}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void handleConfirm()}
            disabled={removeMutation.isPending}
          >
            {removeMutation.isPending && (
              <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
            )}
            <span>{m.project_settings_remove_member_confirm()}</span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
