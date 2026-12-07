import { z } from "zod"
import { m } from "@/paraglide/messages"

export const issueStatusNameSchema = z.object({
  value: z
    .string()
    .trim()
    .min(1, { error: () => m.board_settings_status_required() })
    .max(255, { error: () => m.board_settings_status_too_long() }),
})

export const issueTypeNameSchema = z.object({
  value: z
    .string()
    .trim()
    .min(1, { error: () => m.board_settings_type_required() })
    .max(255, { error: () => m.board_settings_type_too_long() }),
})

export type IssueStatusNameFormData = z.infer<typeof issueStatusNameSchema>
export type IssueTypeNameFormData = z.infer<typeof issueTypeNameSchema>
