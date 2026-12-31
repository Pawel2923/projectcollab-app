import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckIcon, Loader2Icon, PlusIcon } from "lucide-react"
import { Controller, useForm, type UseFormSetError } from "react-hook-form"
import { m } from "@/paraglide/messages"
import { mapApiPlatformViolations } from "@/shared/api"
import { cn } from "@/shared/lib/utils"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@/shared/ui"
import {
  CreateOrganizationUseCase,
  createOrganizationUseCase as defaultCreateOrganizationUseCase,
} from "../../application/use-cases/create-organization.use-case"
import {
  createOrganizationSchema,
  type CreateOrganizationFormData,
} from "../../application/validation/create-organization.schema"
import {
  isOrganizationError,
  type CreateOrganizationError,
} from "../../domain/errors/organization-error"
import type { Organization } from "../../domain/models/organization"

export interface CreateOrganizationFormProps extends Omit<
  React.ComponentProps<"div">,
  "children"
> {
  readonly createOrganizationUseCaseInstance?: CreateOrganizationUseCase
  readonly onCreated?: (organization: Organization) => void
}

export function applyCreateOrganizationError(
  error: CreateOrganizationError | unknown,
  setError: UseFormSetError<CreateOrganizationFormData>
): void {
  if (isOrganizationError(error) && error.kind === "validation_error") {
    const mapped = mapApiPlatformViolations(error.violations, {
      allowedFields: ["name"] as const,
    })

    const nameMessage = mapped.fieldErrors.name?.[0]
    if (nameMessage) {
      setError("name", { message: nameMessage })
      return
    }

    setError("root", {
      message: mapped.formErrors[0] ?? mapped.summary,
    })
    return
  }

  setError("root", { message: m.organizations_create_error() })
}

export function CreateOrganizationForm({
  className,
  createOrganizationUseCaseInstance = defaultCreateOrganizationUseCase,
  onCreated,
  ...props
}: CreateOrganizationFormProps) {
  const [createdSuccess, setCreatedSuccess] = React.useState(false)

  const {
    control,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<CreateOrganizationFormData>({
    resolver: zodResolver(createOrganizationSchema),
    defaultValues: {
      name: "",
    },
    mode: "onSubmit",
  })

  const onSubmit = async (data: CreateOrganizationFormData) => {
    clearErrors()
    setCreatedSuccess(false)

    try {
      const result = await createOrganizationUseCaseInstance.execute({
        name: data.name,
      })

      if (!result.ok) {
        applyCreateOrganizationError(result.error, setError)
        return
      }

      reset({ name: "" })
      setCreatedSuccess(true)
      onCreated?.(result.value)
    } catch (err: unknown) {
      applyCreateOrganizationError(err, setError)
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">
            {m.organizations_create_title()}
          </CardTitle>
          <CardDescription>
            {m.organizations_create_description()}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="grid gap-6">
              {createdSuccess && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-md bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400"
                >
                  <CheckIcon className="h-4 w-4 shrink-0" />
                  <span>{m.organizations_create_success()}</span>
                </div>
              )}

              <div className="grid gap-2">
                <Label htmlFor="organization-name">
                  {m.organizations_create_name_label()}
                </Label>
                <Controller
                  control={control}
                  name="name"
                  render={({ field }) => (
                    <Input
                      id="organization-name"
                      type="text"
                      placeholder={m.organizations_create_name_placeholder()}
                      autoComplete="off"
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={
                        errors.name ? "organization-name-error" : undefined
                      }
                      {...field}
                      value={field.value ?? ""}
                      name="organization-name"
                      disabled={isSubmitting}
                      onChange={(event) => {
                        field.onChange(event)
                        if (createdSuccess) {
                          setCreatedSuccess(false)
                        }
                      }}
                    />
                  )}
                />
                {errors.name?.message && (
                  <span
                    id="organization-name-error"
                    className="text-sm text-destructive"
                    role="alert"
                  >
                    {errors.name.message}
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

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                <PlusIcon className="h-4 w-4" />
                <span>{m.organizations_create_submit()}</span>
                {isSubmitting && (
                  <Loader2Icon className="h-4 w-4 animate-spin" />
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
