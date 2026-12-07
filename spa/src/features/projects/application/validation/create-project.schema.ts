import { z } from "zod"
import { m } from "@/paraglide/messages"

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => m.projects_create_name_required() })
    .max(255, { error: () => m.projects_create_name_too_long() }),
})

export type CreateProjectFormData = z.infer<typeof createProjectSchema>
