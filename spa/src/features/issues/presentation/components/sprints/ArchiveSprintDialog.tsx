import { Loader2 } from "lucide-react"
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
import { useArchiveProjectSprintMutation } from "../../hooks/use-sprints"

export interface ArchiveSprintDialogProps {
  readonly projectId: number
  readonly sprintId: number
  readonly sprintName: string
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onArchived?: () => void
  readonly onError?: (message: string) => void
}

export function ArchiveSprintDialog({
  projectId,
  sprintId,
  sprintName,
  open,
  onOpenChange,
  onArchived,
  onError,
}: ArchiveSprintDialogProps) {
  const archiveMutation = useArchiveProjectSprintMutation(projectId)

  const handleConfirm = async () => {
    const result = await archiveMutation.mutateAsync(sprintId)
    if (result.ok) {
      onOpenChange(false)
      onArchived?.()
    } else {
      onError?.(result.error.message || m.sprints_delete_error())
    }
  }

  const busy = archiveMutation.isPending

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.sprints_delete_dialog_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {m.sprints_delete_dialog_description({ name: sprintName })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>
            {m.board_settings_cancel()}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => void handleConfirm()}
          >
            {busy && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            <span>{m.sprints_delete_confirm()}</span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
