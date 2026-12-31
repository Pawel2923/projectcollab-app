import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, PlusIcon } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { m } from "@/paraglide/messages"
import {
  localDateTimeInputToUtcIso,
  utcIsoToLocalDateTimeInput,
} from "@/shared/datetime"
import {
  Button,
  DateTimeLocalInput,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
  Textarea,
} from "@/shared/ui"
import {
  createCreateSprintSchema,
  type CreateSprintFormData,
} from "../../../application/validation/create-sprint.schema"
import type { ProjectSprint } from "../../../domain/models/issue"
import { useCreateProjectSprintMutation } from "../../hooks/use-issues"

export interface CreateSprintDialogProps {
  readonly projectId: number
  readonly onCreated?: (sprint: ProjectSprint) => void
}

export function CreateSprintDialog({
  projectId,
  onCreated,
}: CreateSprintDialogProps) {
  const [open, setOpen] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const createSprintMutation = useCreateProjectSprintMutation(projectId)

  const sprintFormSchema = React.useMemo(() => createCreateSprintSchema(), [])
  const minDateTime = React.useMemo(
    () => utcIsoToLocalDateTimeInput(new Date().toISOString()),
    []
  )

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

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (!nextOpen) {
      setErrorMessage(null)
      reset()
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

    const result = await createSprintMutation.mutateAsync({
      projectId,
      name: data.name,
      goal: data.goal || undefined,
      startDate: startIso.value,
      endDate: endIso.value,
    })

    if (result.ok) {
      reset()
      setOpen(false)
      onCreated?.(result.value)
    } else {
      setErrorMessage(result.error.message || m.board_settings_sprint_error())
    }
  }

  const busy = isSubmitting || createSprintMutation.isPending

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button type="button" />}>
        <PlusIcon className="size-4" aria-hidden="true" />
        <span>{m.sprints_add_button()}</span>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{m.sprints_create_dialog_title()}</DialogTitle>
          <DialogDescription>
            {m.sprints_create_dialog_description()}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => void handleSubmit(onSubmit)(event)}
          className="space-y-4"
          noValidate
        >
          {errorMessage && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {errorMessage}
            </p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="create-sprint-name">
              {m.board_settings_sprint_name_label()}
            </Label>
            <Controller
              control={control}
              name="name"
              render={({ field }) => (
                <Input
                  id="create-sprint-name"
                  placeholder={m.board_settings_sprint_name_placeholder()}
                  autoComplete="off"
                  aria-invalid={Boolean(errors.name)}
                  {...field}
                  value={field.value ?? ""}
                  name="create-sprint-name"
                  disabled={busy}
                />
              )}
            />
            {errors.name && (
              <p className="text-xs text-destructive" role="alert">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-sprint-goal">
              {m.board_settings_sprint_goal_label()}
            </Label>
            <Textarea
              id="create-sprint-goal"
              placeholder={m.board_settings_sprint_goal_placeholder()}
              disabled={busy}
              rows={3}
              {...register("goal")}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="create-sprint-start">
                {m.board_settings_sprint_start_label()}
              </Label>
              <DateTimeLocalInput
                id="create-sprint-start"
                min={minDateTime}
                disabled={busy}
                aria-invalid={Boolean(errors.startDate)}
                {...register("startDate")}
              />
              {errors.startDate && (
                <p className="text-xs text-destructive" role="alert">
                  {errors.startDate.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-sprint-end">
                {m.board_settings_sprint_end_label()}
              </Label>
              <DateTimeLocalInput
                id="create-sprint-end"
                min={minDateTime}
                disabled={busy}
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

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={busy}
            >
              {m.board_settings_cancel()}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              <span>{m.sprints_create_submit()}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
