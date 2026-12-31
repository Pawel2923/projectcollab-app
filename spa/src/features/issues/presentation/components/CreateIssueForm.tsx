import { zodResolver } from "@hookform/resolvers/zod"
import {
  Bug,
  ClipboardList,
  CornerDownRight,
  Loader2Icon,
  PlusIcon,
} from "lucide-react"
import { Controller, useForm, type UseFormSetError } from "react-hook-form"
import { m } from "@/paraglide/messages"
import { mapApiPlatformViolations } from "@/shared/api"
import type { Result } from "@/shared/result"
import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@/shared/ui"
import {
  createIssueSchema,
  type CreateIssueFormData,
} from "../../application/validation/create-issue.schema"
import { isIssueError, type IssueError } from "../../domain/errors/issue-error"
import type {
  BoardIssue,
  IssuePriority,
  IssueStatus,
  IssueType,
} from "../../domain/models/issue"
import type { CreateIssueCommand } from "../../domain/ports/issue-gateway.port"
import { formatIssuePriorityLabel } from "../issue-labels"
import { IssueSelector } from "./IssueSelector"

const PRIORITIES: readonly IssuePriority[] = [
  "low",
  "medium",
  "high",
  "critical",
]

const ALLOWED_VIOLATION_FIELDS = [
  "title",
  "description",
  "priority",
  "status",
  "type",
] as const

const VIOLATION_TO_FORM_FIELD: Record<
  (typeof ALLOWED_VIOLATION_FIELDS)[number],
  keyof CreateIssueFormData
> = {
  title: "title",
  description: "description",
  priority: "priority",
  status: "statusId",
  type: "typeId",
}

export function applyCreateIssueError(
  error: IssueError | unknown,
  setError: UseFormSetError<CreateIssueFormData>
): void {
  if (isIssueError(error)) {
    if (error.kind === "validation") {
      const normalizedViolations = error.violations.map((violation) => ({
        propertyPath: violation.propertyPath ?? "",
        message: violation.message,
        ...(violation.code ? { code: violation.code } : {}),
      }))
      const mapped = mapApiPlatformViolations(normalizedViolations, {
        allowedFields: ALLOWED_VIOLATION_FIELDS,
      })

      let appliedFieldError = false
      for (const apiField of ALLOWED_VIOLATION_FIELDS) {
        const message = mapped.fieldErrors[apiField]?.[0]
        if (message) {
          setError(VIOLATION_TO_FORM_FIELD[apiField], { message })
          appliedFieldError = true
        }
      }

      if (appliedFieldError) {
        return
      }

      setError("root", {
        message: mapped.formErrors[0] ?? mapped.summary,
      })
      return
    }

    if (error.kind === "forbidden") {
      setError("root", { message: m.issue_create_forbidden() })
      return
    }
  }

  setError("root", { message: m.issue_create_error() })
}

function renderIssueTypeIcon(typeValue: string) {
  const normalized = typeValue.trim().toUpperCase()
  if (normalized === "TASK") {
    return <ClipboardList className="size-4 shrink-0" aria-hidden="true" />
  }
  if (normalized === "SUBTASK") {
    return <CornerDownRight className="size-4 shrink-0" aria-hidden="true" />
  }
  if (normalized === "BUG") {
    return <Bug className="size-4 shrink-0" aria-hidden="true" />
  }
  return null
}

export interface CreateIssueFormProps {
  readonly projectId: number
  readonly statuses: readonly IssueStatus[]
  readonly types: readonly IssueType[]
  readonly onSubmitIssue: (
    command: CreateIssueCommand
  ) => Promise<Result<BoardIssue, IssueError>>
  readonly onCreated?: (issue: BoardIssue) => void
  readonly onCancel?: () => void
}

export function CreateIssueForm({
  projectId,
  statuses,
  types,
  onSubmitIssue,
  onCreated,
  onCancel,
}: CreateIssueFormProps) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<CreateIssueFormData>({
    resolver: zodResolver(createIssueSchema),
    defaultValues: {
      title: "",
      typeId: "",
      statusId: "",
      priority: "medium",
      description: "",
      parentIssueIri: "",
      relatedIssueIris: [],
    },
    mode: "onSubmit",
  })

  const onSubmit = async (data: CreateIssueFormData) => {
    clearErrors()

    const statusId = Number.parseInt(data.statusId, 10)
    const typeId = Number.parseInt(data.typeId, 10)
    if (
      !Number.isInteger(statusId) ||
      statusId <= 0 ||
      !Number.isInteger(typeId) ||
      typeId <= 0
    ) {
      setError("root", { message: m.issue_create_error() })
      return
    }

    try {
      const result = await onSubmitIssue({
        projectId,
        title: data.title,
        description: data.description,
        priority: data.priority,
        statusId,
        typeId,
        parentIssueIri: data.parentIssueIri,
        relatedIssueIris: data.relatedIssueIris,
      })

      if (!result.ok) {
        applyCreateIssueError(result.error, setError)
        return
      }

      reset()
      onCreated?.(result.value)
    } catch (err: unknown) {
      applyCreateIssueError(err, setError)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="create-issue-title">
            {m.issue_create_title_label()}
          </Label>
          <Controller
            control={control}
            name="title"
            render={({ field }) => (
              <Input
                id="create-issue-title"
                type="text"
                placeholder={m.issue_create_title_placeholder()}
                autoComplete="off"
                aria-invalid={Boolean(errors.title)}
                aria-describedby={
                  errors.title ? "create-issue-title-error" : undefined
                }
                {...field}
                value={field.value ?? ""}
                name="create-issue-title"
                disabled={isSubmitting}
              />
            )}
          />
          {errors.title?.message && (
            <span
              id="create-issue-title-error"
              className="text-sm text-destructive"
              role="alert"
            >
              {errors.title.message}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="grid gap-1.5">
            <Label htmlFor="create-issue-type">
              {m.issue_create_type_label()}
            </Label>
            <Controller
              control={control}
              name="typeId"
              render={({ field }) => {
                const selectedType = types.find(
                  (entry) => String(entry.id) === field.value
                )
                return (
                  <Select<string>
                    value={field.value || null}
                    onValueChange={(val) => field.onChange(val ?? "")}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger
                      id="create-issue-type"
                      className="h-9 w-full"
                      aria-invalid={Boolean(errors.typeId)}
                      aria-describedby={
                        errors.typeId ? "create-issue-type-error" : undefined
                      }
                    >
                      <SelectValue>
                        {selectedType ? (
                          <span className="inline-flex items-center gap-2">
                            {renderIssueTypeIcon(selectedType.value)}
                            <span>{selectedType.value}</span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            {m.issue_create_type_placeholder()}
                          </span>
                        )}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {types.map((type) => (
                        <SelectItem key={type.id} value={String(type.id)}>
                          <span className="inline-flex items-center gap-2">
                            {renderIssueTypeIcon(type.value)}
                            <span>{type.value}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )
              }}
            />
            {errors.typeId?.message && (
              <span
                id="create-issue-type-error"
                className="text-sm text-destructive"
                role="alert"
              >
                {errors.typeId.message}
              </span>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="create-issue-status">
              {m.issue_create_status_label()}
            </Label>
            <Controller
              control={control}
              name="statusId"
              render={({ field }) => {
                const selectedStatus = statuses.find(
                  (entry) => String(entry.id) === field.value
                )
                return (
                  <Select<string>
                    value={field.value || null}
                    onValueChange={(val) => field.onChange(val ?? "")}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger
                      id="create-issue-status"
                      className="h-9 w-full"
                      aria-invalid={Boolean(errors.statusId)}
                      aria-describedby={
                        errors.statusId
                          ? "create-issue-status-error"
                          : undefined
                      }
                    >
                      <SelectValue>
                        {selectedStatus ? (
                          selectedStatus.value
                        ) : (
                          <span className="text-muted-foreground">
                            {m.issue_create_status_placeholder()}
                          </span>
                        )}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {statuses.map((status) => (
                        <SelectItem key={status.id} value={String(status.id)}>
                          {status.value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )
              }}
            />
            {errors.statusId?.message && (
              <span
                id="create-issue-status-error"
                className="text-sm text-destructive"
                role="alert"
              >
                {errors.statusId.message}
              </span>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="create-issue-priority">
              {m.issue_create_priority_label()}
            </Label>
            <Controller
              control={control}
              name="priority"
              render={({ field }) => (
                <Select<string>
                  value={field.value || null}
                  onValueChange={(val) => field.onChange(val ?? "")}
                  disabled={isSubmitting}
                >
                  <SelectTrigger
                    id="create-issue-priority"
                    className="h-9 w-full"
                    aria-invalid={Boolean(errors.priority)}
                    aria-describedby={
                      errors.priority
                        ? "create-issue-priority-error"
                        : undefined
                    }
                  >
                    <SelectValue>
                      {field.value ? (
                        formatIssuePriorityLabel(field.value)
                      ) : (
                        <span className="text-muted-foreground">
                          {m.issue_create_priority_placeholder()}
                        </span>
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((priority) => (
                      <SelectItem key={priority} value={priority}>
                        {formatIssuePriorityLabel(priority)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.priority?.message && (
              <span
                id="create-issue-priority-error"
                className="text-sm text-destructive"
                role="alert"
              >
                {errors.priority.message}
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="create-issue-description">
            {m.issue_create_description_label()}
          </Label>
          <Textarea
            id="create-issue-description"
            rows={4}
            placeholder={m.issue_create_description_placeholder()}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? "create-issue-description-error" : undefined
            }
            {...register("description")}
          />
          {errors.description?.message && (
            <span
              id="create-issue-description-error"
              className="text-sm text-destructive"
              role="alert"
            >
              {errors.description.message}
            </span>
          )}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="create-issue-parent">
            {m.issue_create_parent_label()}
          </Label>
          <Controller
            control={control}
            name="parentIssueIri"
            render={({ field }) => (
              <IssueSelector
                id="create-issue-parent"
                projectId={projectId}
                value={field.value ?? ""}
                onChange={(val) =>
                  field.onChange(typeof val === "string" ? val : "")
                }
                placeholder={m.issue_create_parent_placeholder()}
                disabled={isSubmitting}
                ariaLabel={m.issue_create_parent_label()}
              />
            )}
          />
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="create-issue-related">
            {m.issue_create_related_label()}
          </Label>
          <Controller
            control={control}
            name="relatedIssueIris"
            render={({ field }) => (
              <IssueSelector
                id="create-issue-related"
                projectId={projectId}
                value={field.value ?? []}
                onChange={(val) =>
                  field.onChange(Array.isArray(val) ? val : [])
                }
                multiple
                placeholder={m.issue_create_related_placeholder()}
                disabled={isSubmitting}
                ariaLabel={m.issue_create_related_label()}
              />
            )}
          />
        </div>

        {errors.root?.message && (
          <div
            className="rounded-md bg-destructive/15 p-3 text-center text-sm text-destructive"
            role="alert"
          >
            {errors.root.message}
          </div>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            {m.issue_create_cancel()}
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <PlusIcon className="size-4" aria-hidden="true" />
          )}
          <span>{m.issue_create_submit()}</span>
        </Button>
      </div>
    </form>
  )
}
