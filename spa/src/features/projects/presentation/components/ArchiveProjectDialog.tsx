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
import { useArchiveProjectMutation } from "../hooks/use-projects"

export interface ArchiveProjectDialogProps {
  readonly organizationId: number
  readonly projectId: number
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onArchived?: () => void
}

export function ArchiveProjectDialog({
  organizationId,
  projectId,
  open,
  onOpenChange,
  onArchived,
}: ArchiveProjectDialogProps) {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const archiveMutation = useArchiveProjectMutation()

  const handleOpenChange = (nextOpen: boolean) => {
    if (archiveMutation.isPending) {
      return
    }
    if (!nextOpen) {
      setErrorMessage(null)
    }
    onOpenChange(nextOpen)
  }

  const handleConfirm = async () => {
    setErrorMessage(null)
    try {
      const result = await archiveMutation.mutateAsync({
        organizationId,
        projectId,
      })
      if (!result.ok) {
        setErrorMessage(
          result.error.kind === "forbidden"
            ? m.project_settings_archive_forbidden()
            : m.project_settings_archive_error()
        )
        return
      }

      handleOpenChange(false)
      onArchived?.()
    } catch {
      setErrorMessage(m.project_settings_archive_error())
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.project_settings_archive_title()}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {m.project_settings_archive_description()}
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
            {m.project_settings_archive_cancel()}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void handleConfirm()}
            disabled={archiveMutation.isPending}
          >
            {archiveMutation.isPending && (
              <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
            )}
            <span>{m.project_settings_archive_confirm()}</span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
