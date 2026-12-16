export interface ApiCalendarProviderSyncStatusDto {
  readonly provider?: string
  readonly connected?: boolean
  readonly providerEmail?: string | null
  readonly needsReauth?: boolean
  readonly autoSyncEnabled?: boolean
  readonly scope?: string
  readonly syncStatus?: string
  readonly lastSyncedAt?: string | null
  readonly lastSyncedCount?: number
  readonly lastErrorCode?: string | null
  readonly syncedEventCount?: number
}

export interface ApiProjectCalendarSyncStateDto {
  readonly projectId?: number
  readonly providers?: readonly ApiCalendarProviderSyncStatusDto[]
}
