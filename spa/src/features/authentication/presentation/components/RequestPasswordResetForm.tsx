import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useNavigate } from "@tanstack/react-router"
import { Loader2 } from "lucide-react"
import { m } from "@/paraglide/messages"
import { Button, Input, Label } from "@/shared/ui"
import {
  RequestPasswordResetUseCase,
  requestPasswordResetUseCase as defaultRequestPasswordResetUseCase,
} from "../../application/use-cases/request-password-reset.use-case"
import {
  requestPasswordResetSchema,
  type RequestPasswordResetFormData,
} from "../../application/validation/password-reset.schema"

export interface RequestPasswordResetFormProps {
  requestUseCaseInstance?: RequestPasswordResetUseCase
}

export function RequestPasswordResetForm({
  requestUseCaseInstance = defaultRequestPasswordResetUseCase,
}: RequestPasswordResetFormProps) {
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    clearErrors,
  } = useForm<RequestPasswordResetFormData>({
    resolver: zodResolver(requestPasswordResetSchema),
    defaultValues: { email: "" },
    mode: "onSubmit",
  })

  const onSubmit = async (data: RequestPasswordResetFormData) => {
    clearErrors("root")
    try {
      const result = await requestUseCaseInstance.execute(data.email)
      if (result.ok) {
        await navigate({ to: "/reset-password/sent" })
        return
      }

      setError("root", {
        message: m.auth_reset_password_request_failed(),
      })
    } catch {
      setError("root", {
        message: m.auth_reset_password_request_failed(),
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="reset-email">{m.auth_field_email()}</Label>
          <Input
            id="reset-email"
            type="email"
            autoComplete="email"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "reset-email-error" : undefined}
            {...register("email")}
          />
          {errors.email?.message && (
            <span
              id="reset-email-error"
              className="text-sm text-destructive"
              role="alert"
            >
              {errors.email.message}
            </span>
          )}
        </div>

        {errors.root?.message && (
          <div
            className="rounded-md bg-destructive/15 p-3 text-center text-sm text-destructive"
            role="alert"
          >
            {errors.root.message}
          </div>
        )}

        <Button type="submit" className="w-full gap-2" disabled={isSubmitting}>
          {m.auth_reset_password_request_button()}
          {isSubmitting && <Loader2 className="size-4 animate-spin" />}
        </Button>
      </div>
    </form>
  )
}
