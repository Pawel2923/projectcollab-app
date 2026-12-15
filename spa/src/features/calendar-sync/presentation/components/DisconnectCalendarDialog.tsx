import * as React from "react"
import { m } from "@/paraglide/messages"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Checkbox,
  Label,
} from "@/shared/ui"
import type { CalendarProvider } from "../../domain/models/calendar-sync"
import { getCalendarProviderName } from "./calendar-provider-display"

export interface DisconnectCalendarDialogProps {
  readonly provider: CalendarProvider | null
  readonly isPending: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onConfirm: (
    provider: CalendarProvider,
    removeRemoteEvents: boolean
  ) => void
}

export function DisconnectCalendarDialog({
  provider,
  isPending,
  onOpenChange,
  onConfirm,
}: DisconnectCalendarDialogProps) {
  const [removeRemoteEvents, setRemoveRemoteEvents] = React.useState(false)

  const providerName = provider ? getCalendarProviderName(provider) : ""

  return (
    <AlertDialog
      open={provider !== null}
      onOpenChange={(open) => {
        if (!isPending) {
          if (!open) {
            setRemoveRemoteEvents(false)
          }
          onOpenChange(open)
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.calendar_sync_disconnect_title({ provider: providerName })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {m.calendar_sync_disconnect_description()}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex items-start gap-2.5 py-2">
          <Checkbox
            id="disconnect-remove-remote-events"
            checked={removeRemoteEvents}
            disabled={isPending}
            onCheckedChange={(checked) =>
              setRemoveRemoteEvents(Boolean(checked))
            }
          />
          <Label
            htmlFor="disconnect-remove-remote-events"
            className="text-sm leading-snug font-normal"
          >
            {m.calendar_sync_disconnect_remove_remote()}
          </Label>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>
            {m.calendar_sync_disconnect_cancel()}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={isPending || provider === null}
            onClick={() => {
              if (provider !== null) {
                onConfirm(provider, removeRemoteEvents)
              }
            }}
          >
            {m.calendar_sync_disconnect_confirm()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
