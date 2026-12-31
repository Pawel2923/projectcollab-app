import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, PlusIcon } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { m } from "@/paraglide/messages"
import {
  localDateTimeInputToUtcIso,
  utcIsoToLocalDateTimeInput,
  type UtcIsoString,
} from "@/shared/datetime"
import { cn } from "@/shared/lib/utils"
import type { Result } from "@/shared/result"
import {
  Button,
  DateTimeLocalInput,
  FormattedDateTime,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui"
import {
  createCreateSprintSchema,
  type CreateSprintFormData,
} from "../../application/validation/create-sprint.schema"
import type { IssueError } from "../../domain/errors/issue-error"
import type { ProjectSprint } from "../../domain/models/issue"
import { formatSprintStatusLabel } from "../issue-labels"

export interface BoardSprintsTabProps {
  readonly sprints: readonly ProjectSprint[]
  readonly isBusy: boolean
  readonly onCreateSprint: (input: {
    readonly name: string
    readonly goal?: string
    readonly startDate: UtcIsoString
    readonly endDate: UtcIsoString
  }) => Promise<Result<ProjectSprint, IssueError>>
  readonly onSelectActiveSprint: (
    sprintId: number
  ) => Promise<Result<ProjectSprint, IssueError>>
}

export function BoardSprintsTab({
  sprints,
  isBusy,
  onCreateSprint,
  onSelectActiveSprint,
}: BoardSprintsTabProps) {
  const nonArchivedSprints = React.useMemo(
    () => sprints.filter((sprint) => !sprint.isArchived),
    [sprints]
  )

  const currentActiveSprintId = React.useMemo(() => {
    const active = nonArchivedSprints.find(
      (sprint) => sprint.status === "started"
    )
    return active ? String(active.id) : null
  }, [nonArchivedSprints])

  const [overrideSprintId, setOverrideSprintId] = React.useState<string | null>(
    null
  )
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const selectedSprintId = overrideSprintId ?? currentActiveSprintId

  const minDateTime = React.useMemo(
    () => utcIsoToLocalDateTimeInput(new Date().toISOString()),
    []
  )

  const sprintFormSchema = React.useMemo(() => createCreateSprintSchema(), [])

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateSprintFormData>({
    resolver: zodResolver(sprintFormSchema),
    defaultValues: {
      name: "",
      goal: "",
      startDate: "",
      endDate: "",
    },
  })

  const selectedSprintLabel = React.useMemo(() => {
    if (!selectedSprintId) {
      return null
    }
    const found = nonArchivedSprints.find(
      (sprint) => String(sprint.id) === selectedSprintId
    )
    if (!found) {
      return null
    }
    return `${found.name} (${formatSprintStatusLabel(found.status)})`
  }, [nonArchivedSprints, selectedSprintId])

  const handleActivateSprint = async () => {
    if (!selectedSprintId) {
      return
    }
    setErrorMessage(null)
    const numericId = Number.parseInt(selectedSprintId, 10)
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return
    }

    const result = await onSelectActiveSprint(numericId)
    if (result.ok) {
      setOverrideSprintId(null)
    } else {
      setErrorMessage(result.error.message || m.board_settings_sprint_error())
    }
  }

  const onSubmit = async (data: CreateSprintFormData) => {
    setErrorMessage(null)
    const startIso = localDateTimeInputToUtcIso(data.startDate)
    const endIso = localDateTimeInputToUtcIso(data.endDate)
    if (!startIso.ok || !endIso.ok) {
      setErrorMessage(m.board_settings_sprint_error())
      return
    }

    const result = await onCreateSprint({
      name: data.name,
      goal: data.goal || undefined,
      startDate: startIso.value,
      endDate: endIso.value,
    })

    if (result.ok) {
      setOverrideSprintId(String(result.value.id))
      reset()
    } else {
      setErrorMessage(result.error.message || m.board_settings_sprint_error())
    }
  }

  const submitting = isBusy || isSubmitting

  return (
    <div className="space-y-5">
      {errorMessage && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errorMessage}
        </p>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-medium">
          {m.board_settings_sprint_current_heading()}
        </h3>
        <div className="flex gap-2">
          <Select<string>
            value={selectedSprintId}
            onValueChange={setOverrideSprintId}
            disabled={submitting || nonArchivedSprints.length === 0}
          >
            <SelectTrigger
              className="flex-1"
              aria-label={m.board_settings_sprint_current_heading()}
            >
              <SelectValue>
                {selectedSprintLabel ??
                  m.board_settings_sprint_select_placeholder()}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {nonArchivedSprints.map((sprint) => (
                <SelectItem key={sprint.id} value={String(sprint.id)}>
                  {sprint.name} ({formatSprintStatusLabel(sprint.status)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            onClick={() => void handleActivateSprint()}
            disabled={submitting || !selectedSprintId}
          >
            {submitting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              m.board_settings_sprint_change_button()
            )}
          </Button>
        </div>
      </div>

      <form
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        className="space-y-3"
        noValidate
      >
        <h3 className="text-sm font-medium">
          {m.board_settings_sprint_add_heading()}
        </h3>

        <div className="space-y-1">
          <Label htmlFor="board-sprint-name">
            {m.board_settings_sprint_name_label()}
          </Label>
          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <Input
                id="board-sprint-name"
                placeholder={m.board_settings_sprint_name_placeholder()}
                autoComplete="off"
                aria-invalid={Boolean(errors.name)}
                {...field}
                value={field.value ?? ""}
                name="board-sprint-name"
                disabled={submitting}
              />
            )}
          />
          {errors.name && (
            <p className="text-xs text-destructive" role="alert">
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="board-sprint-goal">
            {m.board_settings_sprint_goal_label()}
          </Label>
          <Input
            id="board-sprint-goal"
            placeholder={m.board_settings_sprint_goal_placeholder()}
            autoComplete="off"
            disabled={submitting}
            {...register("goal")}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="board-sprint-start">
              {m.board_settings_sprint_start_label()}
            </Label>
            <DateTimeLocalInput
              id="board-sprint-start"
              min={minDateTime}
              disabled={submitting}
              aria-invalid={Boolean(errors.startDate)}
              {...register("startDate")}
            />
            {errors.startDate && (
              <p className="text-xs text-destructive" role="alert">
                {errors.startDate.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="board-sprint-end">
              {m.board_settings_sprint_end_label()}
            </Label>
            <DateTimeLocalInput
              id="board-sprint-end"
              min={minDateTime}
              disabled={submitting}
              aria-invalid={Boolean(errors.endDate)}
              {...register("endDate")}
            />
            {errors.endDate && (
              <p className="text-xs text-destructive" role="alert">
                {errors.endDate.message}
              </p>
            )}
          </div>
        </div>

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <PlusIcon className="size-4" aria-hidden="true" />
          )}
          <span>{m.board_settings_sprint_add_button()}</span>
        </Button>
      </form>

      <div className="space-y-2">
        <h3 className="text-sm font-medium">
          {m.board_settings_sprint_all_heading()}
        </h3>
        {sprints.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {m.board_settings_sprint_empty()}
          </p>
        ) : (
          <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
            {sprints.map((sprint) => (
              <div
                key={sprint.id}
                className={cn(
                  "rounded-md border border-border p-3",
                  sprint.status === "started" &&
                    !sprint.isArchived &&
                    "border-primary bg-primary/5"
                )}
              >
                <div className="text-sm font-medium">{sprint.name}</div>
                {sprint.goal && (
                  <div className="text-xs text-muted-foreground">
                    {sprint.goal}
                  </div>
                )}
                <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span>
                    {m.board_settings_sprint_status_label({
                      status: formatSprintStatusLabel(sprint.status),
                    })}
                  </span>
                  {sprint.startDate && (
                    <span>
                      • {m.board_settings_sprint_start_prefix()}{" "}
                      <FormattedDateTime value={sprint.startDate} />
                    </span>
                  )}
                  {sprint.endDate && (
                    <span>
                      • {m.board_settings_sprint_end_prefix()}{" "}
                      <FormattedDateTime value={sprint.endDate} />
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
