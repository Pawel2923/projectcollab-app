import { z } from "zod"
import { m } from "@/paraglide/messages"

export const issueCommentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, { error: () => m.issue_comment_content_required() }),
})

export type IssueCommentFormData = z.infer<typeof issueCommentSchema>
