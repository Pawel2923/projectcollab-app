import { zodResolver } from "@hookform/resolvers/zod"
import { Link } from "@tanstack/react-router"
import { Loader2, MailCheck } from "lucide-react"
import * as React from "react"
import { useForm } from "react-hook-form"
import { m } from "@/paraglide/messages"
import { mapApiPlatformViolations } from "@/shared/api"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Label,
} from "@/shared/ui"
import {
  ResetPasswordUseCase,
  resetPasswordUseCase as defaultResetPasswordUseCase,
} from "../../application/use-cases/reset-password.use-case"
import {
  ValidatePasswordResetTokenUseCase,
  validatePasswordResetTokenUseCase as defaultValidatePasswordResetTokenUseCase,
} from "../../application/use-cases/validate-password-reset-token.use-case"
import {
  resetPasswordSchema,
  type ResetPasswordFormData,
} from "../../application/validation/password-reset.schema"
import { PasswordToggle } from "./PasswordToggle"

type ResetPasswordViewState =
  "checking" | "ready" | "invalid" | "check_failed" | "success"

export interface ResetPasswordViewProps {
  token: string
  validateUseCaseInstance?: ValidatePasswordResetTokenUseCase
  resetUseCaseInstance?: ResetPasswordUseCase
}

export function ResetPasswordView({
  token,
  validateUseCaseInstance = defaultValidatePasswordResetTokenUseCase,
  resetUseCaseInstance = defaultResetPasswordUseCase,
}: ResetPasswordViewProps) {
  const [validation, setValidation] = React.useState<{
    token: string
    state: ResetPasswordViewState
  }>({ token, state: "checking" })
  const viewState = validation.token === token ? validation.state : "checking"
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    clearErrors,
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", repeatPassword: "" },
    mode: "onSubmit",
  })

  React.useEffect(() => {
    let active = true

    void validateUseCaseInstance
      .execute(token)
      .then((result) => {
        if (active) {
          setValidation({
            token,
            state: result.ok ? "ready" : "invalid",
          })
        }
      })
      .catch(() => {
        if (active) {
          setValidation({ token, state: "check_failed" })
        }
      })

    return () => {
      active = false
    }
  }, [token, validateUseCaseInstance])

  const onSubmit = async (data: ResetPasswordFormData) => {
    clearErrors("root")
    try {
      const result = await resetUseCaseInstance.execute({
        token,
        password: data.password,
      })
      if (result.ok) {
        setValidation({ token, state: "success" })
        return
      }

      if (result.error.kind === "validation_error") {
        const validation = mapApiPlatformViolations(result.error.violations, {
          allowedFields: ["plainPassword"] as const,
        })
        const passwordError = validation.fieldErrors.plainPassword?.[0]
        setError(passwordError ? "password" : "root", {
          message: passwordError ?? m.auth_reset_password_submit_failed(),
        })
        return
      }

      setValidation({ token, state: "invalid" })
    } catch {
      setError("root", {
        message: m.auth_reset_password_submit_failed(),
      })
    }
  }

  const showRecovery = viewState === "invalid" || viewState === "check_failed"

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <div className="w-full max-w-sm">
        {viewState === "checking" ? (
          <Card>
            <CardContent className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span role="status">{m.auth_reset_password_checking_link()}</span>
            </CardContent>
          </Card>
        ) : showRecovery ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">
                <h1>
                  {viewState === "invalid"
                    ? m.auth_reset_password_invalid_link_title()
                    : m.auth_reset_password_check_failed_title()}
                </h1>
              </CardTitle>
              <CardDescription>
                {viewState === "invalid"
                  ? m.auth_reset_password_invalid_link_description()
                  : m.auth_reset_password_check_failed()}
              </CardDescription>
            </CardHeader>
            <CardFooter className="flex flex-col gap-3">
              <Button className="w-full" render={<Link to="/reset-password" />}>
                {m.auth_reset_password_request_new_link()}
              </Button>
              <Link
                to="/signin"
                className="text-sm font-medium text-dark-primary underline underline-offset-4 transition-colors hover:text-primary dark:text-primary dark:hover:text-primary/80"
              >
                {m.auth_reset_password_back_to_signin()}
              </Link>
            </CardFooter>
          </Card>
        ) : viewState === "success" ? (
          <Card>
            <CardHeader className="flex flex-col items-center gap-3 text-center">
              <div className="rounded-full bg-primary/10 p-3 text-primary">
                <MailCheck className="size-8" aria-hidden="true" />
              </div>
              <CardTitle className="text-xl">
                <h1>{m.auth_reset_password_success_title()}</h1>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-center text-sm text-muted-foreground">
              <p>{m.auth_reset_password_success_description()}</p>
            </CardContent>
            <CardFooter>
              <Button className="w-full" render={<Link to="/signin" />}>
                {m.auth_reset_password_sent_back_button()}
              </Button>
            </CardFooter>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">
                <h1>{m.auth_reset_password_title()}</h1>
              </CardTitle>
              <CardDescription>
                {m.auth_reset_password_form_description()}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <div className="grid gap-5">
                  <div className="grid gap-2">
                    <Label htmlFor="reset-password">
                      {m.auth_reset_password_new_password()}
                    </Label>
                    <PasswordToggle
                      id="reset-password"
                      autoComplete="new-password"
                      disabled={isSubmitting}
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={
                        errors.password ? "reset-password-error" : undefined
                      }
                      {...register("password")}
                    />
                    {errors.password?.message && (
                      <span
                        id="reset-password-error"
                        className="text-sm text-destructive"
                        role="alert"
                      >
                        {errors.password.message}
                      </span>
                    )}
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="reset-repeat-password">
                      {m.auth_reset_password_repeat_password()}
                    </Label>
                    <PasswordToggle
                      id="reset-repeat-password"
                      autoComplete="new-password"
                      disabled={isSubmitting}
                      aria-invalid={Boolean(errors.repeatPassword)}
                      aria-describedby={
                        errors.repeatPassword
                          ? "reset-repeat-password-error"
                          : undefined
                      }
                      {...register("repeatPassword")}
                    />
                    {errors.repeatPassword?.message && (
                      <span
                        id="reset-repeat-password-error"
                        className="text-sm text-destructive"
                        role="alert"
                      >
                        {errors.repeatPassword.message}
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

                  <Button
                    type="submit"
                    className="w-full gap-2"
                    disabled={isSubmitting}
                  >
                    {m.auth_reset_password_submit_button()}
                    {isSubmitting && (
                      <Loader2 className="size-4 animate-spin" />
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
