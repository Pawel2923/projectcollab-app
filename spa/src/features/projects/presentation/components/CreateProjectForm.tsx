import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckIcon, Loader2Icon, PlusIcon } from "lucide-react"
import { Controller, useForm, type UseFormSetError } from "react-hook-form"
import { m } from "@/paraglide/messages"
import { mapApiPlatformViolations } from "@/shared/api"
import { getAppLocale, getLocaleLabel, SUPPORTED_LOCALES } from "@/shared/i18n"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui"
import {
  CreateProjectUseCase,
  createProjectUseCase as defaultCreateProjectUseCase,
} from "../../application/use-cases/create-project.use-case"
import {
  createProjectSchema,
  type CreateProjectFormData,
} from "../../application/validation/create-project.schema"
import {
  isProjectError,
  type CreateProjectError,
} from "../../domain/errors/project-error"
import type { Project } from "../../domain/models/project"

export interface CreateProjectFormProps extends Omit<
  React.ComponentProps<"div">,
  "children"
> {
  readonly organizationId: number
  readonly createProjectUseCaseInstance?: CreateProjectUseCase
  readonly onCreated?: (project: Project) => void
}

export function applyCreateProjectError(
  error: CreateProjectError | unknown,
  setError: UseFormSetError<CreateProjectFormData>
): void {
  if (isProjectError(error)) {
    if (error.kind === "validation_error") {
      const mapped = mapApiPlatformViolations(error.violations, {
        allowedFields: ["name", "locale"] as const,
      })

      const nameMessage = mapped.fieldErrors.name?.[0]
      if (nameMessage) {
        setError("name", { message: nameMessage })
      }

      const localeMessage = mapped.fieldErrors.locale?.[0]
      if (localeMessage) {
        setError("locale", { message: localeMessage })
      }

      if (nameMessage || localeMessage) {
        return
      }

      setError("root", {
        message: mapped.formErrors[0] ?? mapped.summary,
      })
      return
    }

    if (error.kind === "forbidden") {
      setError("root", { message: m.projects_create_forbidden() })
      return
    }
  }

  setError("root", { message: m.projects_create_error() })
}

export function CreateProjectForm({
  organizationId,
  className,
  createProjectUseCaseInstance = defaultCreateProjectUseCase,
  onCreated,
  ...props
}: CreateProjectFormProps) {
  const [createdSuccess, setCreatedSuccess] = React.useState(false)
  const currentLocale = getAppLocale()

  const {
    control,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<CreateProjectFormData>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      name: "",
      locale: currentLocale,
    },
    mode: "onSubmit",
  })

  const onSubmit = async (data: CreateProjectFormData) => {
    clearErrors()
    setCreatedSuccess(false)

    try {
      const result = await createProjectUseCaseInstance.execute({
        organizationId,
        name: data.name,
        ...(data.locale !== undefined ? { locale: data.locale } : {}),
      })

      if (!result.ok) {
        applyCreateProjectError(result.error, setError)
        return
      }

      reset({ name: "", locale: currentLocale })
      setCreatedSuccess(true)
      onCreated?.(result.value)
    } catch (err: unknown) {
      applyCreateProjectError(err, setError)
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">{m.projects_create_title()}</CardTitle>
          <CardDescription>{m.projects_create_description()}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="grid gap-6">
              {createdSuccess && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-md bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400"
                >
                  <CheckIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{m.projects_create_success()}</span>
                </div>
              )}

              <div className="grid gap-2">
                <Label htmlFor="project-name">
                  {m.projects_create_name_label()}
                </Label>
                <Controller
                  control={control}
                  name="name"
                  render={({ field }) => (
                    <Input
                      id="project-name"
                      type="text"
                      placeholder={m.projects_create_name_placeholder()}
                      autoComplete="off"
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={
                        errors.name ? "project-name-error" : undefined
                      }
                      {...field}
                      value={field.value ?? ""}
                      name="project-name"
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
                    id="project-name-error"
                    className="text-sm text-destructive"
                    role="alert"
                  >
                    {errors.name.message}
                  </span>
                )}
              </div>

              <div className="grid gap-2">
                <Label htmlFor="project-locale">
                  {m.projects_create_locale_label()}
                </Label>
                <Controller
                  control={control}
                  name="locale"
                  render={({ field }) => (
                    <Select
                      value={field.value ?? currentLocale}
                      onValueChange={(value) => {
                        if (createdSuccess) {
                          setCreatedSuccess(false)
                        }
                        field.onChange(value)
                      }}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger
                        id="project-locale"
                        className="w-full"
                        aria-invalid={Boolean(errors.locale)}
                        aria-describedby={
                          errors.locale
                            ? "project-locale-error"
                            : "project-locale-description"
                        }
                      >
                        <SelectValue
                          placeholder={m.projects_create_locale_placeholder()}
                        >
                          {(value) =>
                            value
                              ? getLocaleLabel(value)
                              : m.projects_create_locale_placeholder()
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {SUPPORTED_LOCALES.map((loc) => (
                          <SelectItem key={loc} value={loc}>
                            {getLocaleLabel(loc)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <p
                  id="project-locale-description"
                  className="text-xs text-muted-foreground"
                >
                  {m.projects_create_locale_description()}
                </p>
                {errors.locale?.message && (
                  <span
                    id="project-locale-error"
                    className="text-sm text-destructive"
                    role="alert"
                  >
                    {errors.locale.message}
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
                <PlusIcon className="h-4 w-4" aria-hidden="true" />
                <span>{m.projects_create_submit()}</span>
                {isSubmitting && (
                  <Loader2Icon
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
