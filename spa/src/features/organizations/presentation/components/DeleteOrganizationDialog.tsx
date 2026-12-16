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
import { useArchiveOrganizationMutation } from "../hooks/use-organizations"

export interface DeleteOrganizationDialogProps {
  readonly organizationId: number
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onDeleted?: () => void
}

export function DeleteOrganizationDialog({
  organizationId,
  open,
  onOpenChange,
  onDeleted,
}: DeleteOrganizationDialogProps) {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const archiveMutation = useArchiveOrganizationMutation()

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setErrorMessage(null)
    }
    onOpenChange(nextOpen)
  }

  const handleConfirm = async () => {
    setErrorMessage(null)

    try {
      const result = await archiveMutation.mutateAsync({ organizationId })
      if (!result.ok) {
        setErrorMessage(
          result.error.kind === "forbidden"
            ? m.organizations_delete_forbidden()
            : m.organizations_delete_error()
        )
        return
      }

      handleOpenChange(false)
      onDeleted?.()
    } catch {
      setErrorMessage(m.organizations_delete_error())
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.organizations_delete_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {m.organizations_delete_description()}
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
          <AlertDialogCancel disabled={archiveMutation.isPending}>
            {m.organizations_delete_cancel()}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void handleConfirm()}
            disabled={archiveMutation.isPending}
          >
            {archiveMutation.isPending && (
              <Loader2Icon className="h-4 w-4 animate-spin" />
            )}
            <span>{m.organizations_delete_confirm()}</span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
