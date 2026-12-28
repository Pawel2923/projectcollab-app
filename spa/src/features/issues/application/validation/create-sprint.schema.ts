import { z } from "zod"
import { m } from "@/paraglide/messages"
import {
  parseLocalDateTimeInput,
  requiredLocalDateTimeSchema,
} from "@/shared/datetime"

export function createCreateSprintSchema(
  nowProvider: () => Date = () => new Date()
) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, { error: () => m.board_settings_sprint_name_required() })
        .max(255, { error: () => m.board_settings_sprint_name_too_long() }),
      goal: z.string().trim().optional(),
      startDate: requiredLocalDateTimeSchema({
        required: m.board_settings_sprint_start_required(),
        invalid: m.board_settings_sprint_start_invalid(),
      }),
      endDate: requiredLocalDateTimeSchema({
        required: m.board_settings_sprint_end_required(),
        invalid: m.board_settings_sprint_end_invalid(),
      }),
    })
    .superRefine((values, ctx) => {
      const start = parseLocalDateTimeInput(values.startDate)
      const end = parseLocalDateTimeInput(values.endDate)

      if (start && start.getTime() < nowProvider().getTime()) {
        ctx.addIssue({
          code: "custom",
          path: ["startDate"],
          message: m.board_settings_sprint_start_past(),
        })
      }

      if (start && end && end.getTime() <= start.getTime()) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: m.board_settings_sprint_end_after_start(),
        })
      }
    })
}

export const createSprintSchema = createCreateSprintSchema()

export type CreateSprintFormData = z.infer<typeof createSprintSchema>
