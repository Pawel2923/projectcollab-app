import * as React from "react"
import {
  ChevronDownIcon,
  DownloadIcon,
  Loader2Icon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  FormattedDateTime,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/shared/ui"
import type { IssueError } from "../../../domain/errors/issue-error"
import type { IssueAttachment } from "../../../domain/models/issue"
import { validateAttachmentFile } from "../../../domain/services/issue-attachments"
import {
  useDeleteIssueAttachmentMutation,
  useDownloadIssueAttachmentMutation,
  useUploadIssueAttachmentMutation,
} from "../../hooks/use-issue-details"
import { AttachmentFileIcon } from "./AttachmentFileIcon"

export interface IssueAttachmentsSectionProps {
  readonly issueId: number
  readonly issueIri: string
  readonly attachments: readonly IssueAttachment[]
  readonly canEdit: boolean
}

function mapUploadError(error: IssueError): string {
  if (error.kind === "validation") {
    const code = error.violations[0]?.code
    if (code === "FILE_TOO_LARGE") {
      return m.issue_attachments_file_too_large()
    }
    if (code === "FILE_EMPTY") {
      return m.issue_attachments_file_empty()
    }
    return error.message
  }
  if (error.kind === "forbidden") {
    return m.issue_attachments_upload_forbidden()
  }
  return m.issue_attachments_upload_error()
}

function triggerBrowserBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(objectUrl)
}

export function IssueAttachmentsSection({
  issueId,
  issueIri,
  attachments,
  canEdit,
}: IssueAttachmentsSectionProps) {
  const [open, setOpen] = React.useState(true)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [downloadingId, setDownloadingId] = React.useState<number | null>(null)
  const [deletingId, setDeletingId] = React.useState<number | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const uploadMutation = useUploadIssueAttachmentMutation(issueId)
  const downloadMutation = useDownloadIssueAttachmentMutation()
  const deleteMutation = useDeleteIssueAttachmentMutation(issueId)

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) {
      return
    }

    setErrorMessage(null)

    const validation = validateAttachmentFile(file)
    if (!validation.ok) {
      setErrorMessage(mapUploadError(validation.error))
      return
    }

    const result = await uploadMutation.mutateAsync({
      issueId,
      issueIri,
      file,
    })

    if (!result.ok) {
      setErrorMessage(mapUploadError(result.error))
    }
  }

  const handleDownload = async (attachment: IssueAttachment) => {
    if (attachment.pendingScan) {
      return
    }
    setErrorMessage(null)
    setDownloadingId(attachment.id)
    try {
      const result = await downloadMutation.mutateAsync(attachment.id)
      if (!result.ok) {
        if (result.error.kind === "conflict") {
          setErrorMessage(m.issue_attachments_download_pending_scan())
        } else if (result.error.kind === "forbidden") {
          setErrorMessage(m.issue_attachments_download_forbidden())
        } else {
          setErrorMessage(m.issue_attachments_download_error())
        }
        return
      }
      triggerBrowserBlobDownload(result.value, attachment.filename)
    } finally {
      setDownloadingId(null)
    }
  }

  const handleDelete = async (attachmentId: number) => {
    setErrorMessage(null)
    setDeletingId(attachmentId)
    try {
      const result = await deleteMutation.mutateAsync(attachmentId)
      if (!result.ok) {
        setErrorMessage(
          result.error.kind === "forbidden"
            ? m.issue_attachments_delete_forbidden()
            : m.issue_attachments_delete_error()
        )
      }
    } finally {
      setDeletingId(null)
    }
  }

  const isUploading = uploadMutation.isPending

  return (
    <div className="rounded-lg border border-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/40"
      >
        <span>
          {m.issue_attachments_title()}{" "}
          <span className="text-muted-foreground">({attachments.length})</span>
        </span>
        <ChevronDownIcon
          className={cn(
            "size-4 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="space-y-3 border-t border-border px-3.5 py-3">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-md bg-destructive/15 p-2.5 text-sm text-destructive"
            >
              {errorMessage}
            </div>
          )}

          {attachments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {m.issue_attachments_empty()}
            </p>
          ) : (
            <ul className="space-y-2">
              {attachments.map((attachment) => {
                const isDownloading = downloadingId === attachment.id
                const isDeleting = deletingId === attachment.id
                const isPendingScan = attachment.pendingScan

                return (
                  <li
                    key={attachment.iri}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-3 py-2 text-sm"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <AttachmentFileIcon
                        filename={attachment.filename}
                        mimeType={attachment.type}
                      />
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <button
                              type="button"
                              onClick={() => void handleDownload(attachment)}
                              disabled={isDownloading || isPendingScan}
                              aria-label={m.issue_attachments_download_aria({
                                filename: attachment.filename,
                              })}
                              className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 truncate text-left font-medium text-foreground hover:underline disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:no-underline"
                            >
                              <span className="truncate">
                                {attachment.filename}
                              </span>
                              {isDownloading ? (
                                <Loader2Icon
                                  className="size-3.5 shrink-0 animate-spin text-muted-foreground"
                                  aria-hidden="true"
                                />
                              ) : isPendingScan ? null : (
                                <DownloadIcon
                                  className="size-3.5 shrink-0 text-muted-foreground"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          }
                        />
                        <TooltipContent>
                          {isPendingScan
                            ? m.issue_attachments_pending_scan_tooltip()
                            : attachment.filename}
                        </TooltipContent>
                      </Tooltip>
                      {isPendingScan && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                          <Loader2Icon
                            className="size-3 animate-spin"
                            aria-hidden="true"
                          />
                          {m.issue_attachments_scanning()}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        <FormattedDateTime
                          value={attachment.uploadedAt}
                          preset="date"
                        />
                      </span>

                      {canEdit && (
                        <AlertDialog>
                          <AlertDialogTrigger
                            render={
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                disabled={isDeleting}
                                aria-label={m.issue_attachments_delete_aria({
                                  filename: attachment.filename,
                                })}
                                className="text-muted-foreground hover:text-destructive"
                              >
                                {isDeleting ? (
                                  <Loader2Icon
                                    className="size-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Trash2Icon
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                              </Button>
                            }
                          />
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>
                                {m.issue_attachments_delete_dialog_title()}
                              </AlertDialogTitle>
                              <AlertDialogDescription>
                                {m.issue_attachments_delete_dialog_description({
                                  filename: attachment.filename,
                                })}
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>
                                {m.issue_attachments_delete_dialog_cancel()}
                              </AlertDialogCancel>
                              <Button
                                type="button"
                                variant="destructive"
                                onClick={() => void handleDelete(attachment.id)}
                              >
                                {m.issue_attachments_delete_dialog_confirm()}
                              </Button>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          {canEdit && (
            <div className="space-y-1.5">
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(event) => void handleFileChange(event)}
                disabled={isUploading}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full gap-2"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploading ? (
                  <Loader2Icon
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <UploadIcon className="size-4" aria-hidden="true" />
                )}
                <span>
                  {isUploading
                    ? m.issue_attachments_uploading()
                    : m.issue_attachments_add()}
                </span>
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                {m.issue_attachments_size_limit_hint()}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
