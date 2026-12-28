import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query"
import { useUserContext } from "@/features/authentication"
import { projectKeys } from "@/features/projects"
import {
  buildUserProjectIssuesTopic,
  buildUserProjectSprintsTopic,
  useMercureSubscription,
} from "@/shared/api"
import type { Result } from "@/shared/result"
import { issueKeys } from "../../application/issue-keys"
import {
  createIssueStatusUseCase,
  createIssueTypeUseCase,
  deleteIssueStatusUseCase,
  deleteIssueTypeUseCase,
  listIssueResolutionsUseCase,
  listIssueStatusesUseCase,
  listIssueTypesUseCase,
  updateIssueStatusLabelUseCase,
  updateIssueTypeLabelUseCase,
} from "../../application/use-cases/board-metadata.use-cases"
import { createIssueUseCase } from "../../application/use-cases/create-issue.use-case"
import { listProjectIssuesUseCase } from "../../application/use-cases/list-project-issues.use-case"
import {
  createProjectSprintUseCase,
  listProjectSprintsUseCase,
  setActiveProjectSprintUseCase,
  type SetActiveProjectSprintCommand,
} from "../../application/use-cases/sprint-settings.use-cases"
import { updateIssueStatusUseCase } from "../../application/use-cases/update-issue-status.use-case"
import { updateIssueUseCase } from "../../application/use-cases/update-issue.use-case"
import type { IssueError } from "../../domain/errors/issue-error"
import type {
  BoardIssue,
  IssueDetail,
  IssueFilterOption,
  IssueResolution,
  IssueSortOption,
  IssueStatus,
  IssueType,
  ProjectSprint,
} from "../../domain/models/issue"
import type {
  CreateIssueCommand,
  CreateIssueStatusCommand,
  CreateIssueTypeCommand,
  CreateProjectSprintCommand,
  UpdateIssueStatusLabelCommand,
  UpdateIssueTypeLabelCommand,
} from "../../domain/ports/issue-gateway.port"
import { applyOptimisticIssueReparent } from "../../domain/services/issue-list-tree"
import { applyOptimisticIssueStatusMove } from "../../domain/services/kanban-board"

export function useProjectIssuesQuery(
  projectId: number,
  sortOptions: readonly IssueSortOption[],
  filterOptions: readonly IssueFilterOption[]
): UseQueryResult<readonly BoardIssue[], IssueError> {
  return useQuery({
    queryKey: issueKeys.boardIssues(projectId, sortOptions, filterOptions),
    queryFn: async () => {
      const result = await listProjectIssuesUseCase.execute({
        projectId,
        sortOptions,
        filterOptions,
      })
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useSearchProjectIssuesQuery(
  projectId: number,
  search: string,
  enabled: boolean = true
): UseQueryResult<readonly BoardIssue[], IssueError> {
  const trimmedSearch = search.trim()
  return useQuery({
    queryKey: issueKeys.searchIssues(projectId, trimmedSearch),
    enabled,
    queryFn: async () => {
      const filterOptions: readonly IssueFilterOption[] = trimmedSearch
        ? [{ field: "title", operator: "partial", value: trimmedSearch }]
        : []
      const result = await listProjectIssuesUseCase.execute({
        projectId,
        filterOptions,
      })
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useCreateIssueMutation(
  projectId: number
): UseMutationResult<
  Result<BoardIssue, IssueError>,
  unknown,
  CreateIssueCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: CreateIssueCommand) =>
      createIssueUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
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

export function useIssueStatusesQuery(
  projectId: number,
  enabled: boolean = true
): UseQueryResult<readonly IssueStatus[], IssueError> {
  return useQuery({
    queryKey: issueKeys.statuses(projectId),
    enabled,
    queryFn: async () => {
      const result = await listIssueStatusesUseCase.execute(projectId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useIssueTypesQuery(
  projectId: number,
  enabled: boolean = true
): UseQueryResult<readonly IssueType[], IssueError> {
  return useQuery({
    queryKey: issueKeys.types(projectId),
    enabled,
    queryFn: async () => {
      const result = await listIssueTypesUseCase.execute(projectId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useIssueResolutionsQuery(
  projectId: number,
  enabled: boolean = true
): UseQueryResult<readonly IssueResolution[], IssueError> {
  return useQuery({
    queryKey: issueKeys.resolutions(projectId),
    enabled,
    queryFn: async () => {
      const result = await listIssueResolutionsUseCase.execute(projectId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useProjectSprintsQuery(
  projectId: number,
  enabled: boolean = true
): UseQueryResult<readonly ProjectSprint[], IssueError> {
  return useQuery({
    queryKey: issueKeys.sprints(projectId),
    enabled,
    queryFn: async () => {
      const result = await listProjectSprintsUseCase.execute(projectId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export interface MoveIssueStatusVariables {
  readonly issueId: number
  readonly targetStatus: IssueStatus
}

interface MoveIssueStatusContext {
  readonly previousIssues?: readonly BoardIssue[]
}

export function applyOptimisticBoardMoveToCache(
  queryClient: QueryClient,
  boardKey: ReturnType<typeof issueKeys.boardIssues>,
  issueId: number,
  targetStatus: IssueStatus
): readonly BoardIssue[] | undefined {
  const previousIssues =
    queryClient.getQueryData<readonly BoardIssue[]>(boardKey)
  if (previousIssues) {
    queryClient.setQueryData<readonly BoardIssue[]>(
      boardKey,
      applyOptimisticIssueStatusMove(previousIssues, issueId, targetStatus)
    )
  }
  void queryClient.cancelQueries({ queryKey: boardKey })
  return previousIssues
}

export function useUpdateIssueStatusMutation(
  projectId: number,
  sortOptions: readonly IssueSortOption[],
  filterOptions: readonly IssueFilterOption[]
): UseMutationResult<
  Result<BoardIssue, IssueError>,
  unknown,
  MoveIssueStatusVariables,
  MoveIssueStatusContext
> {
  const queryClient = useQueryClient()
  const boardKey = issueKeys.boardIssues(projectId, sortOptions, filterOptions)

  return useMutation({
    mutationFn: ({ issueId, targetStatus }: MoveIssueStatusVariables) =>
      updateIssueStatusUseCase.execute({
        issueId,
        statusId: targetStatus.id,
      }),
    onMutate: ({ issueId, targetStatus }) => {
      const previousIssues = applyOptimisticBoardMoveToCache(
        queryClient,
        boardKey,
        issueId,
        targetStatus
      )
      return { previousIssues }
    },
    onSuccess: (result, _variables, context) => {
      if (!result.ok && context?.previousIssues) {
        queryClient.setQueryData(boardKey, context.previousIssues)
      }
    },
    onError: (_error, _variables, context) => {
      if (context?.previousIssues) {
        queryClient.setQueryData(boardKey, context.previousIssues)
      }
    },
    onSettled: (_data, _error, variables) => {
      invalidateQueriesForIssueStatusMove(
        queryClient,
        projectId,
        variables.issueId
      )
    },
  })
}

export interface ReparentIssueVariables {
  readonly issueId: number
  readonly targetParentIri: string | null
}

interface ReparentIssueContext {
  readonly previousIssues?: readonly BoardIssue[]
}

export function applyOptimisticReparentToCache(
  queryClient: QueryClient,
  boardKey: ReturnType<typeof issueKeys.boardIssues>,
  issueId: number,
  targetParentIri: string | null
): readonly BoardIssue[] | undefined {
  const previousIssues =
    queryClient.getQueryData<readonly BoardIssue[]>(boardKey)
  if (previousIssues) {
    queryClient.setQueryData<readonly BoardIssue[]>(
      boardKey,
      applyOptimisticIssueReparent(previousIssues, issueId, targetParentIri)
    )
  }
  void queryClient.cancelQueries({ queryKey: boardKey })
  return previousIssues
}

export function invalidateQueriesForIssueReparent(
  queryClient: QueryClient,
  projectId: number
): void {
  void queryClient.invalidateQueries({
    queryKey: issueKeys.projectIssues(projectId),
  })
  void queryClient.invalidateQueries({
    queryKey: issueKeys.details(),
  })
  void queryClient.invalidateQueries({
    queryKey: projectKeys.overview(projectId),
  })
}

export function useReparentIssueMutation(
  projectId: number,
  sortOptions: readonly IssueSortOption[],
  filterOptions: readonly IssueFilterOption[]
): UseMutationResult<
  Result<IssueDetail, IssueError>,
  unknown,
  ReparentIssueVariables,
  ReparentIssueContext
> {
  const queryClient = useQueryClient()
  const boardKey = issueKeys.boardIssues(projectId, sortOptions, filterOptions)

  return useMutation({
    mutationFn: ({ issueId, targetParentIri }: ReparentIssueVariables) =>
      updateIssueUseCase.execute({
        issueId,
        parentIssueIri: targetParentIri,
      }),
    onMutate: ({ issueId, targetParentIri }) => {
      const previousIssues = applyOptimisticReparentToCache(
        queryClient,
        boardKey,
        issueId,
        targetParentIri
      )
      return { previousIssues }
    },
    onSuccess: (result, _variables, context) => {
      if (!result.ok && context?.previousIssues) {
        queryClient.setQueryData(boardKey, context.previousIssues)
      }
    },
    onError: (_error, _variables, context) => {
      if (context?.previousIssues) {
        queryClient.setQueryData(boardKey, context.previousIssues)
      }
    },
    onSettled: () => {
      invalidateQueriesForIssueReparent(queryClient, projectId)
    },
  })
}

export function useCreateIssueStatusMutation(
  projectId: number
): UseMutationResult<
  Result<IssueStatus, IssueError>,
  unknown,
  CreateIssueStatusCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: CreateIssueStatusCommand) =>
      createIssueStatusUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.statuses(projectId),
        })
        void queryClient.invalidateQueries({
          queryKey: projectKeys.overview(projectId),
        })
      }
    },
  })
}

export function useUpdateIssueStatusLabelMutation(
  projectId: number
): UseMutationResult<
  Result<IssueStatus, IssueError>,
  unknown,
  UpdateIssueStatusLabelCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: UpdateIssueStatusLabelCommand) =>
      updateIssueStatusLabelUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.statuses(projectId),
        })
        void queryClient.invalidateQueries({
          queryKey: projectKeys.overview(projectId),
        })
      }
    },
  })
}

export function useDeleteIssueStatusMutation(
  projectId: number
): UseMutationResult<Result<void, IssueError>, unknown, number> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (statusId: number) =>
      deleteIssueStatusUseCase.execute(statusId),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.statuses(projectId),
        })
        void queryClient.invalidateQueries({
          queryKey: projectKeys.overview(projectId),
        })
      }
    },
  })
}

export function useCreateIssueTypeMutation(
  projectId: number
): UseMutationResult<
  Result<IssueType, IssueError>,
  unknown,
  CreateIssueTypeCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: CreateIssueTypeCommand) =>
      createIssueTypeUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.types(projectId),
        })
      }
    },
  })
}

export function useUpdateIssueTypeLabelMutation(
  projectId: number
): UseMutationResult<
  Result<IssueType, IssueError>,
  unknown,
  UpdateIssueTypeLabelCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: UpdateIssueTypeLabelCommand) =>
      updateIssueTypeLabelUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.types(projectId),
        })
      }
    },
  })
}

export function useDeleteIssueTypeMutation(
  projectId: number
): UseMutationResult<Result<void, IssueError>, unknown, number> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (typeId: number) => deleteIssueTypeUseCase.execute(typeId),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.types(projectId),
        })
      }
    },
  })
}

export function useCreateProjectSprintMutation(
  projectId: number
): UseMutationResult<
  Result<ProjectSprint, IssueError>,
  unknown,
  CreateProjectSprintCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: CreateProjectSprintCommand) =>
      createProjectSprintUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.sprints(projectId),
        })
      }
    },
  })
}

export function useSetActiveProjectSprintMutation(
  projectId: number
): UseMutationResult<
  Result<ProjectSprint, IssueError>,
  unknown,
  SetActiveProjectSprintCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: SetActiveProjectSprintCommand) =>
      setActiveProjectSprintUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.sprints(projectId),
        })
      }
    },
  })
}

export function extractIssueIdFromMercurePayload(
  payload: unknown
): number | null {
  if (!payload || typeof payload !== "object") {
    return null
  }

  const record = payload as { readonly "@id"?: unknown; readonly id?: unknown }
  if (
    typeof record.id === "number" &&
    Number.isSafeInteger(record.id) &&
    record.id > 0
  ) {
    return record.id
  }

  if (typeof record["@id"] === "string") {
    const match = record["@id"].match(/^\/core-api\/issues\/(\d+)(?:\/)?$/)
    if (match?.[1]) {
      const parsed = Number.parseInt(match[1], 10)
      return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
    }
  }

  return null
}

export function invalidateQueriesForIssueStatusMove(
  queryClient: QueryClient,
  projectId: number,
  issueId: number
): void {
  void queryClient.invalidateQueries({
    queryKey: issueKeys.projectIssues(projectId),
  })
  void queryClient.invalidateQueries({
    queryKey: issueKeys.detail(issueId),
  })
  void queryClient.invalidateQueries({
    queryKey: projectKeys.overview(projectId),
  })
}

export function invalidateQueriesForProjectIssueEvent(
  queryClient: QueryClient,
  projectId: number,
  payload: unknown
): void {
  void queryClient.invalidateQueries({
    queryKey: issueKeys.projectIssues(projectId),
  })
  void queryClient.invalidateQueries({
    queryKey: issueKeys.sprints(projectId),
  })
  void queryClient.invalidateQueries({
    queryKey: projectKeys.overview(projectId),
  })

  const issueId = extractIssueIdFromMercurePayload(payload)
  if (issueId !== null) {
    void queryClient.invalidateQueries({
      queryKey: issueKeys.detail(issueId),
    })
  } else {
    void queryClient.invalidateQueries({
      queryKey: issueKeys.details(),
    })
  }
}

export function useProjectIssuesRealtimeSync(
  projectId: number,
  enabled: boolean = true
): void {
  const queryClient = useQueryClient()
  const userId = useUserContext()?.user?.id ?? null
  const canSubscribe = enabled && userId !== null && userId > 0

  useMercureSubscription({
    topics: canSubscribe
      ? [
          buildUserProjectIssuesTopic(userId, projectId),
          buildUserProjectSprintsTopic(userId, projectId),
        ]
      : [],
    enabled: canSubscribe,
    onMessage: (payload) => {
      invalidateQueriesForProjectIssueEvent(queryClient, projectId, payload)
    },
  })
}
