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
import type { IssueError } from "../../domain/errors/issue-error"
import type { BoardIssue, ProjectSprint } from "../../domain/models/issue"
import type { UpdateSprintStatusCommand } from "../../domain/ports/issue-gateway.port"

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
