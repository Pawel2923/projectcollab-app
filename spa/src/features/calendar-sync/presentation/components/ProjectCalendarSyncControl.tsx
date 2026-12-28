import * as React from "react"
import { AlertTriangle, CalendarSync, Loader2, RefreshCw } from "lucide-react"
import { useUserContext } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import {
  Badge,
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/ui"
import { startCalendarOAuthConnectUseCase } from "../../application/use-cases/start-calendar-oauth-connect.use-case"
import type { CalendarSyncError } from "../../domain/errors/calendar-sync-error"
import type {
  CalendarProvider,
  CalendarSyncScope,
} from "../../domain/models/calendar-sync"
import { getCalendarSyncSummary } from "../../domain/services/calendar-sync-status"
import {
  useCalendarSyncRealtimeSync,
  useDisconnectCalendarProviderMutation,
  useProjectCalendarSyncQuery,
  useTriggerProjectCalendarSyncMutation,
  useUpdateProjectCalendarSyncMutation,
} from "../hooks/use-project-calendar-sync"
import { CalendarProviderSyncCard } from "./CalendarProviderSyncCard"
import { DisconnectCalendarDialog } from "./DisconnectCalendarDialog"

export interface ProjectCalendarSyncControlProps {
  readonly organizationId: number
  readonly projectId: number
}

function formatActionError(error: CalendarSyncError): string {
  if (error.kind === "rate_limited") {
    return m.calendar_sync_rate_limited()
  }
  return m.calendar_sync_action_failed()
}

export function ProjectCalendarSyncControl({
  organizationId,
  projectId,
}: ProjectCalendarSyncControlProps) {
  const userContext = useUserContext()
  const [actionError, setActionError] = React.useState<string | null>(null)
  const [disconnectProvider, setDisconnectProvider] =
    React.useState<CalendarProvider | null>(null)
  const [pendingProvider, setPendingProvider] =
    React.useState<CalendarProvider | null>(null)

  const syncQuery = useProjectCalendarSyncQuery(projectId)
  useCalendarSyncRealtimeSync(userContext?.user?.id, projectId)

  const updateMutation = useUpdateProjectCalendarSyncMutation(projectId)
  const triggerMutation = useTriggerProjectCalendarSyncMutation(projectId)
  const disconnectMutation = useDisconnectCalendarProviderMutation(projectId)

  const providers = React.useMemo(
    () => syncQuery.data?.providers ?? [],
    [syncQuery.data?.providers]
  )
  const summary = React.useMemo(
    () => getCalendarSyncSummary(providers),
    [providers]
  )

  const ganttPath = `/organizations/${organizationId}/projects/${projectId}/summary/gantt`

  const handleConnect = (provider: CalendarProvider) => {
    setActionError(null)
    startCalendarOAuthConnectUseCase.execute({
      provider,
      redirectUrl: ganttPath,
    })
  }

  const handleUpdate = async (
    provider: CalendarProvider,
    autoSyncEnabled: boolean,
    scope: CalendarSyncScope
  ) => {
    setActionError(null)
    setPendingProvider(provider)
    try {
      const result = await updateMutation.mutateAsync({
        projectId,
        provider,
        autoSyncEnabled,
        scope,
      })
      if (!result.ok) {
        setActionError(formatActionError(result.error))
      }
    } catch {
      setActionError(m.calendar_sync_action_failed())
    } finally {
      setPendingProvider(null)
    }
  }

  const handleSyncNow = async (provider: CalendarProvider) => {
    setActionError(null)
    setPendingProvider(provider)
    try {
      const result = await triggerMutation.mutateAsync({
        projectId,
        provider,
      })
      if (!result.ok) {
        setActionError(formatActionError(result.error))
      }
    } catch {
      setActionError(m.calendar_sync_action_failed())
    } finally {
      setPendingProvider(null)
    }
  }

  const handleDisconnectConfirm = async (
    provider: CalendarProvider,
    removeRemoteEvents: boolean
  ) => {
    setActionError(null)
    try {
      const result = await disconnectMutation.mutateAsync({
        provider,
        removeRemoteEvents,
      })
      if (!result.ok) {
        setActionError(formatActionError(result.error))
        return
      }
      setDisconnectProvider(null)
    } catch {
      setActionError(m.calendar_sync_action_failed())
    }
  }

  return (
    <>
      <Popover>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-slot="calendar-sync-trigger"
              className="h-9 gap-2"
            />
          }
        >
          {summary.isAnySyncing ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : summary.hasReauthRequired || summary.hasError ? (
            <AlertTriangle
              className="h-4 w-4 text-destructive"
              aria-hidden="true"
            />
          ) : (
            <CalendarSync className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {summary.isAnySyncing
              ? m.calendar_sync_button_syncing()
              : m.calendar_sync_button_label()}
          </span>
          {summary.autoSyncCount > 0 && !summary.isAnySyncing && (
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
              {summary.autoSyncCount}
            </Badge>
          )}
        </PopoverTrigger>

        <PopoverContent
          align="end"
          className="w-80 space-y-3 p-4 sm:w-96"
          data-slot="calendar-sync-popover"
        >
          <div className="space-y-1">
            <h3 className="text-sm font-semibold">
              {m.calendar_sync_popover_title()}
            </h3>
            <p className="text-xs text-muted-foreground">
              {m.calendar_sync_popover_description()}
            </p>
            <p className="text-[11px] leading-snug text-muted-foreground/90">
              {m.calendar_sync_privacy_notice()}
            </p>
          </div>

          {actionError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-2 text-xs text-destructive"
            >
              {actionError}
            </div>
          )}

          {syncQuery.isLoading ? (
            <div className="space-y-2" aria-busy="true">
              <div className="h-24 animate-pulse rounded-lg bg-muted" />
              <div className="h-24 animate-pulse rounded-lg bg-muted" />
            </div>
          ) : syncQuery.isError ? (
            <div className="space-y-2 rounded-lg border border-border p-3 text-center">
              <p className="text-xs text-muted-foreground">
                {m.calendar_sync_load_error()}
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void syncQuery.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{m.calendar_sync_retry()}</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {providers.map((providerState) => (
                <CalendarProviderSyncCard
                  key={providerState.provider}
                  state={providerState}
                  isUpdating={
                    updateMutation.isPending &&
                    pendingProvider === providerState.provider
                  }
                  isTriggering={
                    triggerMutation.isPending &&
                    pendingProvider === providerState.provider
                  }
                  onConnect={() => handleConnect(providerState.provider)}
                  onDisconnectRequest={() =>
                    setDisconnectProvider(providerState.provider)
                  }
                  onAutoSyncChange={(enabled) =>
                    void handleUpdate(
                      providerState.provider,
                      enabled,
                      providerState.scope
                    )
                  }
                  onScopeChange={(scope) =>
                    void handleUpdate(
                      providerState.provider,
                      providerState.autoSyncEnabled,
                      scope
                    )
                  }
                  onSyncNow={() => void handleSyncNow(providerState.provider)}
                />
              ))}
            </div>
          )}
        </PopoverContent>
      </Popover>

      <DisconnectCalendarDialog
        provider={disconnectProvider}
        isPending={disconnectMutation.isPending}
        onOpenChange={(open) => {
          if (!open) {
            setDisconnectProvider(null)
          }
        }}
        onConfirm={(provider, removeRemoteEvents) =>
          void handleDisconnectConfirm(provider, removeRemoteEvents)
        }
      />
    </>
  )
}
