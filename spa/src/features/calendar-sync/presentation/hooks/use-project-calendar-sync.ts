import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query"
import {
  buildUserCalendarSyncTopic,
  useMercureSubscription,
} from "@/shared/api"
import type { Result } from "@/shared/result"
import { calendarSyncKeys } from "../../application/calendar-sync-keys"
import { disconnectCalendarProviderUseCase } from "../../application/use-cases/disconnect-calendar-provider.use-case"
import { getProjectCalendarSyncStateUseCase } from "../../application/use-cases/get-project-calendar-sync-state.use-case"
import { triggerProjectCalendarSyncUseCase } from "../../application/use-cases/trigger-project-calendar-sync.use-case"
import { updateProjectCalendarSyncUseCase } from "../../application/use-cases/update-project-calendar-sync.use-case"
import type { CalendarSyncError } from "../../domain/errors/calendar-sync-error"
import type {
  CalendarProviderSyncState,
  ProjectCalendarSyncState,
} from "../../domain/models/calendar-sync"
import type {
  DisconnectCalendarProviderCommand,
  TriggerProjectCalendarSyncCommand,
  UpdateProjectCalendarSyncCommand,
} from "../../domain/ports/calendar-sync-gateway.port"

export function useProjectCalendarSyncQuery(
  projectId: number
): UseQueryResult<ProjectCalendarSyncState, CalendarSyncError> {
  return useQuery({
    queryKey: calendarSyncKeys.project(projectId),
    queryFn: async () => {
      const result = await getProjectCalendarSyncStateUseCase.execute(projectId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
    refetchInterval: (query) => {
      const providers = query.state.data?.providers ?? []
      return providers.some((item) => item.syncStatus === "syncing")
        ? 2500
        : false
    },
  })
}

export function useCalendarSyncRealtimeSync(
  userId: number | null | undefined,
  projectId: number
): void {
  const queryClient = useQueryClient()
  const enabled = typeof userId === "number" && userId > 0

  useMercureSubscription({
    topics: enabled ? [buildUserCalendarSyncTopic(userId)] : [],
    enabled,
    onMessage: () => {
      void queryClient.invalidateQueries({
        queryKey: calendarSyncKeys.project(projectId),
      })
    },
  })
}

export function useUpdateProjectCalendarSyncMutation(
  projectId: number
): UseMutationResult<
  Result<CalendarProviderSyncState, CalendarSyncError>,
  unknown,
  UpdateProjectCalendarSyncCommand
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (command: UpdateProjectCalendarSyncCommand) =>
      updateProjectCalendarSyncUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        queryClient.setQueryData<ProjectCalendarSyncState>(
          calendarSyncKeys.project(projectId),
          (previous) => {
            if (!previous) {
              return previous
            }
            return {
              ...previous,
              providers: previous.providers.map((item) =>
                item.provider === result.value.provider ? result.value : item
              ),
            }
          }
        )
      }
      void queryClient.invalidateQueries({
        queryKey: calendarSyncKeys.project(projectId),
      })
    },
  })
}

export function useTriggerProjectCalendarSyncMutation(
  projectId: number
): UseMutationResult<
  Result<CalendarProviderSyncState, CalendarSyncError>,
  unknown,
  TriggerProjectCalendarSyncCommand
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (command: TriggerProjectCalendarSyncCommand) =>
      triggerProjectCalendarSyncUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        queryClient.setQueryData<ProjectCalendarSyncState>(
          calendarSyncKeys.project(projectId),
          (previous) => {
            if (!previous) {
              return previous
            }
            return {
              ...previous,
              providers: previous.providers.map((item) =>
                item.provider === result.value.provider ? result.value : item
              ),
            }
          }
        )
      }
      void queryClient.invalidateQueries({
        queryKey: calendarSyncKeys.project(projectId),
      })
    },
  })
}

export function useDisconnectCalendarProviderMutation(
  projectId: number
): UseMutationResult<
  Result<void, CalendarSyncError>,
  unknown,
  DisconnectCalendarProviderCommand
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (command: DisconnectCalendarProviderCommand) =>
      disconnectCalendarProviderUseCase.execute(command),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: calendarSyncKeys.project(projectId),
      })
    },
  })
}
