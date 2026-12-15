import { AlertTriangle, CheckCircle2, X } from "lucide-react"
import { m } from "@/paraglide/messages"
import { Button } from "@/shared/ui"
import type { CalendarOAuthFeedback } from "../../domain/models/calendar-sync"
import { getCalendarProviderName } from "./calendar-provider-display"

export interface CalendarOAuthFeedbackBannerProps {
  readonly feedback: CalendarOAuthFeedback | null
  readonly onDismiss: () => void
}

function resolveFeedbackMessage(feedback: CalendarOAuthFeedback): string {
  if (feedback.kind === "connected") {
    return m.calendar_sync_oauth_connected({
      provider: getCalendarProviderName(feedback.provider),
    })
  }

  switch (feedback.code) {
    case "account_already_linked":
      return m.calendar_sync_oauth_error_already_linked()
    case "access_denied":
      return m.calendar_sync_oauth_error_access_denied()
    case "configuration":
      return m.calendar_sync_oauth_error_configuration()
    case "callback_failed":
    default:
      return m.calendar_sync_oauth_error_generic()
  }
}

export function CalendarOAuthFeedbackBanner({
  feedback,
  onDismiss,
}: CalendarOAuthFeedbackBannerProps) {
  if (feedback === null) {
    return null
  }

  const isSuccess = feedback.kind === "connected"

  return (
    <div
      role="status"
      data-slot="calendar-oauth-feedback"
      className={
        isSuccess
          ? "flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300"
          : "flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
      }
    >
      <div className="flex items-center gap-2">
        {isSuccess ? (
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>{resolveFeedbackMessage(feedback)}</span>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="h-6 w-6 shrink-0"
        aria-label={m.calendar_sync_dismiss_feedback()}
        onClick={onDismiss}
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
    </div>
  )
}
