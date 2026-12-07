import { z } from "zod"
import { m } from "@/paraglide/messages"

export const updateProjectNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: () => m.project_settings_name_too_short() })
    .max(50, { error: () => m.project_settings_name_too_long() }),
})

export type UpdateProjectNameFormData = z.infer<typeof updateProjectNameSchema>
