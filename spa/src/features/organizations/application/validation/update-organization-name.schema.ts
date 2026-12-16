import { z } from "zod"
import { m } from "@/paraglide/messages"

export const updateOrganizationNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => m.organizations_create_name_required() })
    .max(255, { error: () => m.organizations_create_name_too_long() }),
})

export type UpdateOrganizationNameFormData = z.infer<
  typeof updateOrganizationNameSchema
>
