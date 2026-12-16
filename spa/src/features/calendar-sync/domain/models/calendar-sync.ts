import type { UtcIsoString } from "@/shared/datetime"

export const CALENDAR_PROVIDERS = ["google", "microsoft-entra-id"] as const
export type CalendarProvider = (typeof CALENDAR_PROVIDERS)[number]

export const CALENDAR_SYNC_SCOPES = ["all_issues", "assigned_to_me"] as const
export type CalendarSyncScope = (typeof CALENDAR_SYNC_SCOPES)[number]

export const CALENDAR_SYNC_STATUSES = [
  "idle",
  "syncing",
  "synced",
  "error",
  "reauth_required",
] as const
export type CalendarSyncStatus = (typeof CALENDAR_SYNC_STATUSES)[number]

export interface CalendarProviderSyncState {
  readonly provider: CalendarProvider
  readonly connected: boolean
  readonly providerEmail: string | null
  readonly needsReauth: boolean
  readonly autoSyncEnabled: boolean
  readonly scope: CalendarSyncScope
  readonly syncStatus: CalendarSyncStatus
  readonly lastSyncedAt: UtcIsoString | null
  readonly lastSyncedCount: number
  readonly lastErrorCode: string | null
  readonly syncedEventCount: number
}

export interface ProjectCalendarSyncState {
  readonly projectId: number
  readonly providers: readonly CalendarProviderSyncState[]
}

export interface CalendarSyncSummary {
  readonly connectedCount: number
  readonly autoSyncCount: number
  readonly isAnySyncing: boolean
  readonly hasReauthRequired: boolean
  readonly hasError: boolean
  readonly latestSyncedAt: UtcIsoString | null
}

export type CalendarOAuthFeedback =
  | { readonly kind: "connected"; readonly provider: CalendarProvider }
  | {
      readonly kind: "error"
      readonly code:
        | "account_already_linked"
        | "access_denied"
        | "configuration"
        | "callback_failed"
    }

export function isCalendarProvider(value: unknown): value is CalendarProvider {
  return (
    typeof value === "string" &&
    (CALENDAR_PROVIDERS as readonly string[]).includes(value)
  )
}

export function isCalendarSyncScope(
  value: unknown
): value is CalendarSyncScope {
  return (
    typeof value === "string" &&
    (CALENDAR_SYNC_SCOPES as readonly string[]).includes(value)
  )
}

export function isCalendarSyncStatus(
  value: unknown
): value is CalendarSyncStatus {
  return (
    typeof value === "string" &&
    (CALENDAR_SYNC_STATUSES as readonly string[]).includes(value)
  )
}
