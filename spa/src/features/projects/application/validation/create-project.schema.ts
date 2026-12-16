import { z } from "zod"
import { m } from "@/paraglide/messages"
import { SUPPORTED_LOCALES } from "@/shared/i18n"

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => m.projects_create_name_required() })
    .max(255, { error: () => m.projects_create_name_too_long() }),
  locale: z.enum(SUPPORTED_LOCALES).optional(),
})

export type CreateProjectFormData = z.infer<typeof createProjectSchema>
