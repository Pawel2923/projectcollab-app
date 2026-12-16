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
import { useArchiveIssueMutation } from "../../hooks/use-issue-details"

export interface ArchiveIssueDialogProps {
  readonly projectId: number
  readonly issueId: number
  readonly issueKey: string
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onArchived: () => void
}

export function ArchiveIssueDialog({
  projectId,
  issueId,
  issueKey,
  open,
  onOpenChange,
  onArchived,
}: ArchiveIssueDialogProps) {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const archiveMutation = useArchiveIssueMutation(projectId, issueId)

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
      const result = await archiveMutation.mutateAsync()
      if (!result.ok) {
        setErrorMessage(
          result.error.kind === "forbidden"
            ? m.issue_delete_forbidden()
            : m.issue_delete_error()
        )
        return
      }

      handleOpenChange(false)
      onArchived()
    } catch {
      setErrorMessage(m.issue_delete_error())
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.issue_delete_dialog_title({ key: issueKey })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {m.issue_delete_dialog_description()}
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
            {m.issue_delete_dialog_cancel()}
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
            <span>{m.issue_delete_dialog_confirm()}</span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
