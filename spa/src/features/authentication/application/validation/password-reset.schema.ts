import { z } from "zod"
import { m } from "@/paraglide/messages"

export const requestPasswordResetSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { message: m.auth_email_required() })
    .email({ message: m.auth_email_invalid() }),
})

export const resetPasswordSchema = z
  .object({
    password: z.string().min(1, { message: m.auth_password_required() }),
    repeatPassword: z.string().min(1, { message: m.auth_password_required() }),
  })
  .refine((data) => data.password === data.repeatPassword, {
    path: ["repeatPassword"],
    message: m.validation_passwords_do_not_match(),
  })

export type RequestPasswordResetFormData = z.infer<
  typeof requestPasswordResetSchema
>

export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>
