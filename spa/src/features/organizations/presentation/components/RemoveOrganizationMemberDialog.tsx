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
import type { OrganizationMember } from "../../domain/models/organization"
import { useRemoveOrganizationMemberMutation } from "../hooks/use-organizations"

export interface RemoveOrganizationMemberDialogProps {
  readonly organizationId: number
  readonly member: OrganizationMember | null
  readonly onOpenChange: (open: boolean) => void
  readonly onRemoved?: (memberDisplayName: string) => void
}

export function RemoveOrganizationMemberDialog({
  organizationId,
  member,
  onOpenChange,
  onRemoved,
}: RemoveOrganizationMemberDialogProps) {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const removeMutation = useRemoveOrganizationMemberMutation()

  const memberDisplayName = member
    ? member.member.username || member.member.email
    : ""

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && removeMutation.isPending) {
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
        memberId: member.id,
      })

      if (!result.ok) {
        setErrorMessage(
          result.error.kind === "forbidden"
            ? m.org_members_remove_forbidden()
            : m.org_members_remove_error()
        )
        return
      }

      onOpenChange(false)
      onRemoved?.(memberDisplayName)
    } catch {
      setErrorMessage(m.org_members_remove_error())
    }
  }

  return (
    <AlertDialog open={Boolean(member)} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.org_members_remove_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {m.org_members_remove_description({ member: memberDisplayName })}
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
            {m.org_members_remove_cancel()}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void handleConfirm()}
            disabled={removeMutation.isPending}
          >
            {removeMutation.isPending && (
              <Loader2Icon className="size-4 animate-spin" />
            )}
            <span>
              {removeMutation.isPending
                ? m.org_members_remove_removing()
                : m.org_members_remove_confirm()}
            </span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
