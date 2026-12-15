import {
  AlertTriangle,
  CalendarSync,
  CheckCircle2,
  Link2,
  Loader2,
  Unlink,
} from "lucide-react"
import { GoogleLogoIcon } from "@/assets/icons/GoogleLogoIcon"
import { MicrosoftLogoIcon } from "@/assets/icons/MicrosoftLogoIcon"
import { m } from "@/paraglide/messages"
import {
  Badge,
  Button,
  FormattedDateTime,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "@/shared/ui"
import {
  isCalendarSyncScope,
  type CalendarProviderSyncState,
  type CalendarSyncScope,
} from "../../domain/models/calendar-sync"
import { canTriggerManualSync } from "../../domain/services/calendar-sync-status"
import { getCalendarProviderName } from "./calendar-provider-display"

export interface CalendarProviderSyncCardProps {
  readonly state: CalendarProviderSyncState
  readonly isUpdating: boolean
  readonly isTriggering: boolean
  readonly onConnect: () => void
  readonly onDisconnectRequest: () => void
  readonly onAutoSyncChange: (enabled: boolean) => void
  readonly onScopeChange: (scope: CalendarSyncScope) => void
  readonly onSyncNow: () => void
}

function ProviderIcon({
  provider,
}: {
  readonly provider: CalendarProviderSyncState["provider"]
}) {
  if (provider === "google") {
    return <GoogleLogoIcon size={18} />
  }
  return <MicrosoftLogoIcon size={18} />
}

function StatusBadge({ state }: { readonly state: CalendarProviderSyncState }) {
  if (!state.connected) {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        {m.calendar_sync_status_not_connected()}
      </Badge>
    )
  }

  if (state.needsReauth || state.syncStatus === "reauth_required") {
    return (
      <Badge variant="destructive" className="gap-1">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        {m.calendar_sync_status_reauth_required()}
      </Badge>
    )
  }

  if (state.syncStatus === "syncing") {
    return (
      <Badge variant="secondary" className="gap-1">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        {m.calendar_sync_status_syncing()}
      </Badge>
    )
  }

  if (state.syncStatus === "error") {
    return (
      <Badge variant="destructive" className="gap-1">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        {m.calendar_sync_status_error()}
      </Badge>
    )
  }

  if (state.syncStatus === "synced") {
    return (
      <Badge variant="secondary" className="gap-1">
        <CheckCircle2 className="h-3 w-3 text-emerald-600" aria-hidden="true" />
        {m.calendar_sync_status_synced()}
      </Badge>
    )
  }

  return (
    <Badge variant="outline" className="text-muted-foreground">
      {m.calendar_sync_status_idle()}
    </Badge>
  )
}

function getScopeLabel(scope: CalendarSyncScope): string {
  return scope === "assigned_to_me"
    ? m.calendar_sync_scope_assigned_to_me()
    : m.calendar_sync_scope_all_issues()
}

export function CalendarProviderSyncCard({
  state,
  isUpdating,
  isTriggering,
  onConnect,
  onDisconnectRequest,
  onAutoSyncChange,
  onScopeChange,
  onSyncNow,
}: CalendarProviderSyncCardProps) {
  const providerName = getCalendarProviderName(state.provider)
  const autoSyncId = `calendar-autosync-${state.provider}`
  const manualSyncAllowed = canTriggerManualSync(state) && !isTriggering

  return (
    <div
      data-slot="calendar-provider-card"
      data-provider={state.provider}
      className="space-y-3 rounded-lg border border-border bg-card p-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <ProviderIcon provider={state.provider} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{providerName}</p>
            {state.connected && state.providerEmail && (
              <p className="truncate text-xs text-muted-foreground">
                {state.providerEmail}
              </p>
            )}
          </div>
        </div>
        <StatusBadge state={state} />
      </div>

      {!state.connected ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="w-full"
          onClick={onConnect}
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{m.calendar_sync_connect_button()}</span>
        </Button>
      ) : state.needsReauth || state.syncStatus === "reauth_required" ? (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="default"
            className="flex-1"
            onClick={onConnect}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{m.calendar_sync_reconnect_button()}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onDisconnectRequest}
            aria-label={m.calendar_sync_disconnect_button()}
          >
            <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={autoSyncId} className="text-xs font-medium">
              {m.calendar_sync_auto_sync_label()}
            </Label>
            <Switch
              id={autoSyncId}
              checked={state.autoSyncEnabled}
              disabled={isUpdating}
              onCheckedChange={(checked) => onAutoSyncChange(Boolean(checked))}
            />
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">
              {m.calendar_sync_scope_label()}
            </span>
            <Select
              value={state.scope}
              disabled={isUpdating}
              onValueChange={(nextValue) => {
                if (isCalendarSyncScope(nextValue)) {
                  onScopeChange(nextValue)
                }
              }}
            >
              <SelectTrigger className="h-8 w-full text-xs">
                <SelectValue>{getScopeLabel(state.scope)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all_issues">
                  {m.calendar_sync_scope_all_issues()}
                </SelectItem>
                <SelectItem value="assigned_to_me">
                  {m.calendar_sync_scope_assigned_to_me()}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {(state.lastSyncedAt || state.syncedEventCount > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
              {state.lastSyncedAt && (
                <span>
                  {m.calendar_sync_last_synced()}:{" "}
                  <FormattedDateTime
                    value={state.lastSyncedAt}
                    intlOptions={{ dateStyle: "short", timeStyle: "short" }}
                  />
                </span>
              )}
              <span>
                {m.calendar_sync_synced_events_count({
                  count: String(state.syncedEventCount),
                })}
              </span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="flex-1"
              disabled={!manualSyncAllowed}
              onClick={onSyncNow}
            >
              {isTriggering || state.syncStatus === "syncing" ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <CalendarSync className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{m.calendar_sync_sync_now_button()}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onDisconnectRequest}
              title={m.calendar_sync_disconnect_button()}
              aria-label={m.calendar_sync_disconnect_button()}
            >
              <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
