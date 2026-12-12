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
import type { ProjectReport } from "../../domain/models/report"
import { useDeleteProjectReportMutation } from "../hooks/use-project-reports"

export interface DeleteReportDialogProps {
  readonly projectId: number
  readonly report: ProjectReport | null
  readonly onOpenChange: (open: boolean) => void
}

export function DeleteReportDialog({
  projectId,
  report,
  onOpenChange,
}: DeleteReportDialogProps) {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const deleteMutation = useDeleteProjectReportMutation()

  const handleOpenChange = (nextOpen: boolean) => {
    if (deleteMutation.isPending) {
      return
    }
    if (!nextOpen) {
      setErrorMessage(null)
    }
    onOpenChange(nextOpen)
  }

  const handleConfirm = async () => {
    if (!report) {
      return
    }
    setErrorMessage(null)
    try {
      const result = await deleteMutation.mutateAsync({
        projectId,
        reportId: report.id,
      })
      if (!result.ok) {
        setErrorMessage(
          result.error.kind === "forbidden"
            ? m.project_reports_delete_forbidden()
            : m.project_reports_delete_error()
        )
        return
      }

      handleOpenChange(false)
    } catch {
      setErrorMessage(m.project_reports_delete_error())
    }
  }

  return (
    <AlertDialog open={report !== null} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.project_reports_delete_title()}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {m.project_reports_delete_description({
              name: report?.name ?? "",
            })}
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
          <AlertDialogCancel disabled={deleteMutation.isPending}>
            {m.project_reports_delete_cancel()}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void handleConfirm()}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending && (
              <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
            )}
            <span>{m.project_reports_delete_confirm()}</span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
