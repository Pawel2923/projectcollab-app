import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckIcon, Loader2Icon } from "lucide-react"
import {
  Controller,
  useForm,
  useWatch,
  type UseFormSetError,
} from "react-hook-form"
import { m } from "@/paraglide/messages"
import { mapApiPlatformViolations } from "@/shared/api"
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
  UpdateOrganizationNameUseCase,
  updateOrganizationNameUseCase as defaultUpdateOrganizationNameUseCase,
} from "../../application/use-cases/update-organization-name.use-case"
import {
  updateOrganizationNameSchema,
  type UpdateOrganizationNameFormData,
} from "../../application/validation/update-organization-name.schema"
import {
  isOrganizationError,
  type UpdateOrganizationError,
} from "../../domain/errors/organization-error"
import type { Organization } from "../../domain/models/organization"

export interface UpdateOrganizationNameFormProps {
  readonly organizationId: number
  readonly currentName: string
  readonly updateOrganizationNameUseCaseInstance?: UpdateOrganizationNameUseCase
  readonly onUpdated?: (organization: Organization) => void
}

export function applyUpdateOrganizationNameError(
  error: UpdateOrganizationError | unknown,
  setError: UseFormSetError<UpdateOrganizationNameFormData>
): void {
  if (isOrganizationError(error)) {
    if (error.kind === "validation_error") {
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

    if (error.kind === "forbidden") {
      setError("root", { message: m.org_settings_rename_forbidden() })
      return
    }
  }

  setError("root", { message: m.org_settings_rename_error() })
}

export function UpdateOrganizationNameForm({
  organizationId,
  currentName,
  updateOrganizationNameUseCaseInstance = defaultUpdateOrganizationNameUseCase,
  onUpdated,
}: UpdateOrganizationNameFormProps) {
  const [savedSuccess, setSavedSuccess] = React.useState(false)

  const {
    control,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<UpdateOrganizationNameFormData>({
    resolver: zodResolver(updateOrganizationNameSchema),
    defaultValues: {
      name: currentName,
    },
    mode: "onSubmit",
  })

  React.useEffect(() => {
    reset({ name: currentName })
  }, [currentName, reset])

  const watchedName = useWatch({ control, name: "name" }) ?? ""
  const isUnchanged = watchedName.trim() === currentName.trim()

  const onSubmit = async (data: UpdateOrganizationNameFormData) => {
    clearErrors()
    setSavedSuccess(false)

    try {
      const result = await updateOrganizationNameUseCaseInstance.execute({
        organizationId,
        name: data.name,
      })

      if (!result.ok) {
        applyUpdateOrganizationNameError(result.error, setError)
        return
      }

      reset({ name: result.value.name })
      setSavedSuccess(true)
      onUpdated?.(result.value)
    } catch (error: unknown) {
      applyUpdateOrganizationNameError(error, setError)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">
          {m.org_settings_rename_title()}
        </CardTitle>
        <CardDescription>{m.org_settings_rename_description()}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="grid max-w-xl gap-5">
            {savedSuccess && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-md bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400"
              >
                <CheckIcon className="size-4 shrink-0" />
                <span>{m.org_settings_rename_success()}</span>
              </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="organization-settings-name">
                {m.org_settings_rename_label()}
              </Label>
              <Controller
                control={control}
                name="name"
                render={({ field }) => (
                  <Input
                    id="organization-settings-name"
                    type="text"
                    placeholder={m.org_settings_rename_placeholder()}
                    autoComplete="off"
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={
                      errors.name
                        ? "organization-settings-name-error"
                        : undefined
                    }
                    {...field}
                    value={field.value ?? ""}
                    name="organization-settings-name"
                    disabled={isSubmitting}
                    onChange={(event) => {
                      field.onChange(event)
                      if (savedSuccess) {
                        setSavedSuccess(false)
                      }
                    }}
                  />
                )}
              />
              {errors.name?.message && (
                <span
                  id="organization-settings-name-error"
                  className="text-sm text-destructive"
                  role="alert"
                >
                  {errors.name.message}
                </span>
              )}
            </div>

            {errors.root?.message && (
              <div
                className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
                role="alert"
              >
                {errors.root.message}
              </div>
            )}

            <Button
              type="submit"
              disabled={isSubmitting || isUnchanged}
              className="w-fit"
            >
              <span>{m.org_settings_rename_submit()}</span>
              {isSubmitting && <Loader2Icon className="size-4 animate-spin" />}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
