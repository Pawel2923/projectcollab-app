import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query"
import { projectKeys } from "@/features/projects"
import type { Result } from "@/shared/result"
import { issueKeys } from "../../application/issue-keys"
import {
  archiveProjectSprintUseCase,
  listBacklogIssuesUseCase,
  listSprintIssuesUseCase,
  updateProjectSprintStatusUseCase,
} from "../../application/use-cases/sprint-settings.use-cases"
import { moveIssueToSprintUseCase } from "../../application/use-cases/move-issue-to-sprint.use-case"
import type { MoveIssueToSprintCommand } from "../../application/use-cases/move-issue-to-sprint.use-case"
import type { IssueError } from "../../domain/errors/issue-error"
import type { BoardIssue, ProjectSprint } from "../../domain/models/issue"
import type { UpdateSprintStatusCommand } from "../../domain/ports/issue-gateway.port"
import {
  applyOptimisticSprintAssignment,
  restoreOptimisticSprintAssignment,
} from "./sprint-assignment-cache"

export function useSprintIssuesQuery(
  projectId: number,
  sprintId: number,
  sprintIri: string,
  enabled: boolean = true
): UseQueryResult<readonly BoardIssue[], IssueError> {
  return useQuery({
    queryKey: issueKeys.sprintIssues(projectId, sprintId),
    enabled: enabled && sprintIri.length > 0,
    queryFn: async () => {
      const result = await listSprintIssuesUseCase.execute(projectId, sprintIri)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useBacklogIssuesQuery(
  projectId: number,
  enabled: boolean = true
): UseQueryResult<readonly BoardIssue[], IssueError> {
  return useQuery({
    queryKey: issueKeys.backlogIssues(projectId),
    enabled,
    queryFn: async () => {
      const result = await listBacklogIssuesUseCase.execute(projectId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useMoveIssueToSprintMutation(
  projectId: number
): UseMutationResult<
  Result<void, IssueError>,
  unknown,
  MoveIssueToSprintCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command) => moveIssueToSprintUseCase.execute(command),
    onMutate: async (command) => {
      await Promise.all([
        queryClient.cancelQueries({
          queryKey: issueKeys.projectIssues(projectId),
        }),
        queryClient.cancelQueries({
          queryKey: issueKeys.details(),
        }),
      ])
      return applyOptimisticSprintAssignment(queryClient, command)
    },
    onSuccess: (result, _command, snapshot) => {
      if (!result.ok && snapshot) {
        restoreOptimisticSprintAssignment(queryClient, snapshot)
      }
    },
    onError: (_error, _command, snapshot) => {
      if (snapshot) {
        restoreOptimisticSprintAssignment(queryClient, snapshot)
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: issueKeys.projectIssues(projectId),
      })
      void queryClient.invalidateQueries({
        queryKey: issueKeys.details(),
      })
    },
  })
}

export function useUpdateProjectSprintStatusMutation(
  projectId: number
): UseMutationResult<
  Result<ProjectSprint, IssueError>,
  unknown,
  UpdateSprintStatusCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: UpdateSprintStatusCommand) =>
      updateProjectSprintStatusUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.sprints(projectId),
        })
        void queryClient.invalidateQueries({
          queryKey: projectKeys.overview(projectId),
        })
      }
    },
  })
}

export function useArchiveProjectSprintMutation(
  projectId: number
): UseMutationResult<Result<void, IssueError>, unknown, number> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (sprintId: number) =>
      archiveProjectSprintUseCase.execute(sprintId),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.sprints(projectId),
        })
        void queryClient.invalidateQueries({
          queryKey: issueKeys.projectIssues(projectId),
        })
        void queryClient.invalidateQueries({
          queryKey: projectKeys.overview(projectId),
        })
      }
    },
  })
}
