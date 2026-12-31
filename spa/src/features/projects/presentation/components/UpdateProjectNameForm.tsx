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
  UpdateProjectNameUseCase,
  updateProjectNameUseCase as defaultUpdateProjectNameUseCase,
} from "../../application/use-cases/update-project-name.use-case"
import {
  updateProjectNameSchema,
  type UpdateProjectNameFormData,
} from "../../application/validation/update-project-name.schema"
import {
  isProjectError,
  type ProjectError,
} from "../../domain/errors/project-error"
import type { Project } from "../../domain/models/project"

export interface UpdateProjectNameFormProps {
  readonly organizationId: number
  readonly project: Project
  readonly updateProjectNameUseCaseInstance?: UpdateProjectNameUseCase
}

export function applyUpdateProjectNameError(
  error: ProjectError | unknown,
  setError: UseFormSetError<UpdateProjectNameFormData>
): void {
  if (isProjectError(error)) {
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
      setError("root", { message: m.project_settings_name_forbidden() })
      return
    }
  }

  setError("root", { message: m.project_settings_name_error() })
}

export function UpdateProjectNameForm({
  organizationId,
  project,
  updateProjectNameUseCaseInstance = defaultUpdateProjectNameUseCase,
}: UpdateProjectNameFormProps) {
  const [savedSuccess, setSavedSuccess] = React.useState(false)
  const {
    control,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<UpdateProjectNameFormData>({
    resolver: zodResolver(updateProjectNameSchema),
    defaultValues: { name: project.name },
    mode: "onSubmit",
  })

  React.useEffect(() => {
    reset({ name: project.name })
  }, [project.name, reset])

  const watchedName = useWatch({ control, name: "name" }) ?? ""
  const isUnchanged = watchedName.trim() === project.name.trim()

  const onSubmit = async (data: UpdateProjectNameFormData) => {
    clearErrors()
    setSavedSuccess(false)
    try {
      const result = await updateProjectNameUseCaseInstance.execute({
        projectId: project.id,
        organizationId,
        name: data.name,
      })
      if (!result.ok) {
        applyUpdateProjectNameError(result.error, setError)
        return
      }
      reset({ name: result.value.name })
      setSavedSuccess(true)
    } catch (error: unknown) {
      applyUpdateProjectNameError(error, setError)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">
          {m.project_settings_name_title()}
        </CardTitle>
        <CardDescription>
          {m.project_settings_name_description()}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="grid max-w-xl gap-5">
            {savedSuccess && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-md bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400"
              >
                <CheckIcon className="size-4 shrink-0" aria-hidden="true" />
                <span>{m.project_settings_name_success()}</span>
              </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="project-settings-name">
                {m.project_settings_name_label()}
              </Label>
              <Controller
                control={control}
                name="name"
                render={({ field }) => (
                  <Input
                    id="project-settings-name"
                    type="text"
                    placeholder={m.project_settings_name_placeholder()}
                    autoComplete="off"
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={
                      errors.name ? "project-settings-name-error" : undefined
                    }
                    {...field}
                    value={field.value ?? ""}
                    name="project-settings-name"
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
                  id="project-settings-name-error"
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
              <span>{m.project_settings_name_submit()}</span>
              {isSubmitting && (
                <Loader2Icon
                  className="size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
