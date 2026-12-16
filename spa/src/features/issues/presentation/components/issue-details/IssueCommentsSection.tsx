import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2Icon, MessageSquareIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import { m } from "@/paraglide/messages"
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  Textarea,
} from "@/shared/ui"
import {
  type IssueCommentFormData,
  issueCommentSchema,
} from "../../../application/validation/issue-comment.schema"
import {
  canManageIssueComment,
  type IssuePermissionContext,
} from "../../../domain/services/issue-permissions"
import {
  useCreateIssueCommentMutation,
  useIssueCommentsQuery,
} from "../../hooks/use-issue-details"
import { IssueCommentItem } from "./IssueCommentItem"

export interface IssueCommentsSectionProps {
  readonly issueId: number
  readonly canCreateComment: boolean
  readonly permissionContext: IssuePermissionContext
}

export function IssueCommentsSection({
  issueId,
  canCreateComment,
  permissionContext,
}: IssueCommentsSectionProps) {
  const commentsQuery = useIssueCommentsQuery(issueId)
  const createMutation = useCreateIssueCommentMutation(issueId)

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<IssueCommentFormData>({
    resolver: zodResolver(issueCommentSchema),
    mode: "onSubmit",
    defaultValues: { content: "" },
  })

  const onAddComment = async (data: IssueCommentFormData) => {
    const result = await createMutation.mutateAsync({
      issueId,
      content: data.content,
    })

    if (!result.ok) {
      setError("root", {
        type: "server",
        message: m.issue_comment_mutation_error(),
      })
      return
    }

    reset({ content: "" })
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2">
          <MessageSquareIcon className="size-5" aria-hidden="true" />
          <span>{m.issue_comments_title()}</span>
          {commentsQuery.data && (
            <span className="text-sm font-normal text-muted-foreground">
              ({commentsQuery.data.length})
            </span>
          )}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-6">
        {canCreateComment && (
          <form
            onSubmit={handleSubmit(onAddComment)}
            noValidate
            className="space-y-3"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="issue-new-comment">
                {m.issue_comment_content_label()}
              </Label>
              <Textarea
                id="issue-new-comment"
                rows={3}
                placeholder={m.issue_comment_content_placeholder()}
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
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2Icon
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{m.issue_comment_add_submit()}</span>
              </Button>
            </div>
          </form>
        )}

        {commentsQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
            <span>{m.issue_comments_loading()}</span>
          </div>
        ) : commentsQuery.isError ? (
          <div
            role="alert"
            className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
          >
            {m.issue_comments_error()}
          </div>
        ) : commentsQuery.data && commentsQuery.data.length > 0 ? (
          <ul className="space-y-3">
            {commentsQuery.data.map((comment) => (
              <IssueCommentItem
                key={comment.id}
                issueId={issueId}
                comment={comment}
                canManage={canManageIssueComment(permissionContext, comment)}
              />
            ))}
          </ul>
        ) : (
          <p className="py-4 text-center text-sm text-muted-foreground">
            {m.issue_comments_empty()}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
