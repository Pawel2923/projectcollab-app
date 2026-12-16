import { z } from "zod"
import { m } from "@/paraglide/messages"

export const createIssueSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: () => m.issue_create_title_required() })
    .max(255, { error: () => m.issue_create_title_too_long() }),
  typeId: z
    .string()
    .trim()
    .min(1, { error: () => m.issue_create_type_required() }),
  statusId: z
    .string()
    .trim()
    .min(1, { error: () => m.issue_create_status_required() }),
  priority: z.enum(["low", "medium", "high", "critical"], {
    error: () => m.issue_create_priority_required(),
  }),
  description: z.string().optional(),
  parentIssueIri: z.string().optional(),
  relatedIssueIris: z.array(z.string()).optional(),
})

export type CreateIssueFormData = z.infer<typeof createIssueSchema>
