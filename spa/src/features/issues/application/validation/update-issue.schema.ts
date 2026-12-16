import { z } from "zod"
import { m } from "@/paraglide/messages"
import {
  localDateTimeInputToUtcIso,
  optionalLocalDateTimeSchema,
} from "@/shared/datetime"
import { parseIssueTimeInput } from "../../domain/services/time-progress"

export const NO_RESOLUTION_VALUE = "__none__" as const

export const updateIssueSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, { error: () => m.issue_create_title_required() })
      .max(255, { error: () => m.issue_create_title_too_long() }),
    description: z.string(),
    statusId: z
      .string()
      .trim()
      .min(1, { error: () => m.issue_create_status_required() }),
    typeId: z
      .string()
      .trim()
      .min(1, { error: () => m.issue_create_type_required() }),
    priority: z.enum(["low", "medium", "high", "critical"], {
      error: () => m.issue_create_priority_required(),
    }),
    resolutionId: z.string(),
    startDate: optionalLocalDateTimeSchema(),
    endDate: optionalLocalDateTimeSchema(),
    estimated: z
      .string()
      .refine((value) => parseIssueTimeInput(value) !== undefined, {
        error: () => m.issue_detail_time_format_invalid(),
      }),
    loggedTime: z
      .string()
      .refine((value) => parseIssueTimeInput(value) !== undefined, {
        error: () => m.issue_detail_time_format_invalid(),
      }),
    assigneeIris: z.array(z.string()),
    parentIssueIri: z.string(),
    relatedIssueIris: z.array(z.string()),
  })
  .superRefine((data, ctx) => {
    const startUtc = data.startDate
      ? localDateTimeInputToUtcIso(data.startDate)
      : null
    const endUtc = data.endDate
      ? localDateTimeInputToUtcIso(data.endDate)
      : null

    if (
      startUtc &&
      endUtc &&
      startUtc.ok &&
      endUtc.ok &&
      new Date(endUtc.value).getTime() < new Date(startUtc.value).getTime()
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: m.issue_detail_end_date_before_start(),
      })
    }
  })

export type UpdateIssueFormData = z.infer<typeof updateIssueSchema>
