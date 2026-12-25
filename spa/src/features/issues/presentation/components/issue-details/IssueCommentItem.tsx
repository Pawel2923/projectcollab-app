import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2Icon, PencilIcon, Trash2Icon } from "lucide-react"
import { useForm } from "react-hook-form"
import {
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import { m } from "@/paraglide/messages"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AppAvatar,
  Button,
  FormattedDateTime,
  Textarea,
} from "@/shared/ui"
import {
  type IssueCommentFormData,
  issueCommentSchema,
} from "../../../application/validation/issue-comment.schema"
import type { IssueComment } from "../../../domain/models/issue"
import {
  useArchiveIssueCommentMutation,
  useUpdateIssueCommentMutation,
} from "../../hooks/use-issue-details"

export interface IssueCommentItemProps {
  readonly issueId: number
  readonly comment: IssueComment
  readonly canManage: boolean
}

export function IssueCommentItem({
  issueId,
  comment,
  canManage,
}: IssueCommentItemProps) {
  const [isEditing, setIsEditing] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)

  const updateMutation = useUpdateIssueCommentMutation(issueId)
  const archiveMutation = useArchiveIssueCommentMutation(issueId)

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<IssueCommentFormData>({
    resolver: zodResolver(issueCommentSchema),
    mode: "onSubmit",
    defaultValues: { content: comment.content },
  })

  React.useEffect(() => {
    reset({ content: comment.content })
  }, [comment.content, reset])

  const authorName = comment.commenter
    ? getUserDisplayName(comment.commenter)
    : m.issue_detail_unknown_user()
  const authorInitials = comment.commenter
    ? generateUserInitials(comment.commenter)
    : "?"

  const handleSaveEdit = async (data: IssueCommentFormData) => {
    const result = await updateMutation.mutateAsync({
      commentId: comment.id,
      content: data.content,
    })

    if (!result.ok) {
      setError("root", {
        type: "server",
        message: m.issue_comment_mutation_error(),
      })
      return
    }

    setIsEditing(false)
  }

  const handleDelete = async () => {
    setDeleteError(null)
    const result = await archiveMutation.mutateAsync(comment.id)
    if (!result.ok) {
      setDeleteError(m.issue_comment_mutation_error())
      return
    }
    setDeleteDialogOpen(false)
  }

  return (
    <li className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <AppAvatar
            initials={authorInitials}
            src={comment.commenter?.imageUrl ?? null}
            size="small"
            ariaLabel={authorName}
          />
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
            <span className="font-semibold text-foreground">{authorName}</span>
            <span className="text-xs text-muted-foreground">
              <FormattedDateTime value={comment.createdAt} preset="dateTime" />
            </span>
            {comment.updatedAt && (
              <span className="text-xs text-muted-foreground">
                ({m.issue_comment_edited_badge()})
              </span>
            )}
          </div>
        </div>

        {canManage && !isEditing && (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={m.issue_comment_edit_action()}
              onClick={() => setIsEditing(true)}
            >
              <PencilIcon className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={m.issue_comment_delete_action()}
              className="text-destructive hover:text-destructive"
              onClick={() => setDeleteDialogOpen(true)}
            >
              <Trash2Icon className="size-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      {isEditing ? (
        <form
          onSubmit={handleSubmit(handleSaveEdit)}
          noValidate
          className="mt-3 space-y-3"
        >
          <Textarea
            rows={3}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.content)}
            {...register("content")}
          />
          {errors.content && (
            <p role="alert" className="text-sm text-destructive">
              {errors.content.message}
            </p>
          )}
          {errors.root && (
            <p role="alert" className="text-sm text-destructive">
              {errors.root.message}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => {
                reset({ content: comment.content })
                setIsEditing(false)
              }}
            >
              {m.issue_comment_cancel_action()}
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2Icon
                  className="size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>{m.issue_comment_save_action()}</span>
            </Button>
          </div>
        </form>
      ) : (
        <p className="mt-3 text-sm whitespace-pre-wrap text-foreground">
          {comment.content}
        </p>
      )}

      <AlertDialog
        open={deleteDialogOpen}
        onOpenChange={(nextOpen) => {
          if (archiveMutation.isPending) {
            return
          }
          if (!nextOpen) {
            setDeleteError(null)
          }
          setDeleteDialogOpen(nextOpen)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {m.issue_comment_delete_dialog_title()}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {m.issue_comment_delete_dialog_description()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <div
              role="alert"
              className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
            >
              {deleteError}
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={archiveMutation.isPending}>
              {m.issue_comment_cancel_action()}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={archiveMutation.isPending}
              onClick={() => void handleDelete()}
            >
              {archiveMutation.isPending && (
                <Loader2Icon
                  className="size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>{m.issue_comment_delete_confirm()}</span>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  )
}
