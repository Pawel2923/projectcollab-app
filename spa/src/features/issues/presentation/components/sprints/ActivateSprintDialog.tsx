import * as React from "react"
import { Loader2 } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui"
import type { ProjectSprint } from "../../../domain/models/issue"
import { useSetActiveProjectSprintMutation } from "../../hooks/use-issues"

export interface ActivateSprintDialogProps {
  readonly projectId: number
  readonly createdSprints: readonly ProjectSprint[]
  readonly allSprints: readonly ProjectSprint[]
  readonly onActivated?: (sprint: ProjectSprint) => void
}

export function ActivateSprintDialog({
  projectId,
  createdSprints,
  allSprints,
  onActivated,
}: ActivateSprintDialogProps) {
  const [open, setOpen] = React.useState(false)
  const [selectedSprintId, setSelectedSprintId] = React.useState<string | null>(
    null
  )
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const setActiveSprintMutation = useSetActiveProjectSprintMutation(projectId)

  const selectedSprint = React.useMemo(
    () =>
      createdSprints.find((sprint) => String(sprint.id) === selectedSprintId) ??
      null,
    [createdSprints, selectedSprintId]
  )

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (!nextOpen) {
      setSelectedSprintId(null)
      setErrorMessage(null)
    }
  }

  const handleActivate = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selectedSprint) {
      return
    }

    setErrorMessage(null)
    const result = await setActiveSprintMutation.mutateAsync({
      targetSprintId: selectedSprint.id,
      existingSprints: allSprints,
    })

    if (result.ok) {
      setSelectedSprintId(null)
      setOpen(false)
      onActivated?.(result.value)
    } else {
      setErrorMessage(result.error.message || m.sprints_activate_error())
    }
  }

  const busy = setActiveSprintMutation.isPending

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button type="button" className="w-full" />}>
        {m.sprints_activate_button()}
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{m.sprints_activate_dialog_title()}</DialogTitle>
          <DialogDescription>
            {m.sprints_activate_dialog_description()}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => void handleActivate(event)}
          className="space-y-4"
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
            <Label htmlFor="activate-sprint-select">
              {m.sprints_activate_select_label()}
            </Label>
            <Select<string>
              value={selectedSprintId}
              onValueChange={setSelectedSprintId}
              disabled={busy || createdSprints.length === 0}
            >
              <SelectTrigger
                id="activate-sprint-select"
                className="w-full"
                aria-label={m.sprints_activate_select_label()}
              >
                <SelectValue>
                  {selectedSprint?.name ??
                    m.sprints_activate_select_placeholder()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {createdSprints.map((sprint) => (
                  <SelectItem key={sprint.id} value={String(sprint.id)}>
                    {sprint.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
            <Button type="submit" disabled={busy || !selectedSprint}>
              {busy && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              <span>{m.sprints_activate_submit()}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
