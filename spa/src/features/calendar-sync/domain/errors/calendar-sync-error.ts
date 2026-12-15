export type CalendarSyncErrorKind =
  | "forbidden"
  | "not_found"
  | "provider_not_connected"
  | "reauth_required"
  | "rate_limited"
  | "validation"
  | "network"
  | "unknown"

export interface CalendarSyncError {
  readonly kind: CalendarSyncErrorKind
  readonly message: string
}

export function createCalendarSyncError(
  kind: CalendarSyncErrorKind,
  message: string
): CalendarSyncError {
  return { kind, message }
}
