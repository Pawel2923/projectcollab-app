import { z } from "zod"
import { m } from "@/paraglide/messages"

export function createUpdateProfileSchema() {
  return z.object({
    username: z
      .string()
      .trim()
      .min(1, m.validation_not_blank())
      .max(255, m.validation_too_long()),
    email: z
      .string()
      .trim()
      .min(1, m.validation_not_blank())
      .email(m.validation_invalid_email())
      .max(180, m.validation_too_long()),
  })
}

export type UpdateProfileFormValues = z.infer<
  ReturnType<typeof createUpdateProfileSchema>
>
