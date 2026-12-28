import { z } from "zod"
import { m } from "@/paraglide/messages"

export interface UpdateProfileSchemaOptions {
  readonly currentEmail?: string
  readonly hasPassword?: boolean
}

export function createUpdateProfileSchema(
  options: UpdateProfileSchemaOptions = {}
) {
  const normalizedCurrentEmail = (options.currentEmail ?? "")
    .trim()
    .toLowerCase()
  const requiresPasswordForEmailChange = options.hasPassword !== false

  return z
    .object({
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
      currentPassword: z.string().optional(),
    })
    .superRefine((values, ctx) => {
      if (!requiresPasswordForEmailChange) {
        return
      }
      const nextEmail = values.email.trim().toLowerCase()
      if (
        normalizedCurrentEmail !== "" &&
        nextEmail !== normalizedCurrentEmail &&
        (!values.currentPassword || values.currentPassword.length === 0)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["currentPassword"],
          message: m.account_current_password_required(),
        })
      }
    })
}

export type UpdateProfileFormValues = z.infer<
  ReturnType<typeof createUpdateProfileSchema>
>
