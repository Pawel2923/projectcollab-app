import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query"
import { useUserContext } from "@/features/authentication"
import { projectKeys } from "@/features/projects"
import {
  buildUserIssueCommentsTopic,
  buildUserProjectIssuesTopic,
  buildUserProjectSprintsTopic,
  useMercureSubscription,
} from "@/shared/api"
import type { Result } from "@/shared/result"
import { issueKeys } from "../../application/issue-keys"
import { archiveIssueUseCase } from "../../application/use-cases/archive-issue.use-case"
import { getIssueUseCase } from "../../application/use-cases/get-issue.use-case"
import {
  deleteIssueAttachmentUseCase,
  downloadIssueAttachmentUseCase,
  uploadIssueAttachmentUseCase,
} from "../../application/use-cases/issue-attachments.use-cases"
import {
  archiveIssueCommentUseCase,
  createIssueCommentUseCase,
  listIssueCommentsUseCase,
  updateIssueCommentUseCase,
} from "../../application/use-cases/issue-comments.use-cases"
import { updateIssueUseCase } from "../../application/use-cases/update-issue.use-case"
import type { IssueError } from "../../domain/errors/issue-error"
import type {
  IssueAttachment,
  IssueComment,
  IssueDetail,
} from "../../domain/models/issue"
import type {
  CreateIssueCommentCommand,
  UpdateIssueCommand,
  UpdateIssueCommentCommand,
  UploadIssueAttachmentCommand,
} from "../../domain/ports/issue-gateway.port"

export function useIssueDetailQuery(
  issueId: number
): UseQueryResult<IssueDetail, IssueError> {
  return useQuery({
    queryKey: issueKeys.detail(issueId),
    queryFn: async () => {
      const result = await getIssueUseCase.execute(issueId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
    refetchInterval: (query) =>
      query.state.data?.attachments.some((attachment) => attachment.pendingScan)
        ? 3000
        : false,
  })
}

export function useUpdateIssueMutation(
  projectId: number,
  issueId: number
): UseMutationResult<
  Result<IssueDetail, IssueError>,
  unknown,
  UpdateIssueCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: UpdateIssueCommand) =>
      updateIssueUseCase.execute(command),
    onSuccess: (result, command) => {
      if (result.ok) {
        queryClient.setQueryData(issueKeys.detail(issueId), result.value)
        if (
          command.parentIssueIri !== undefined ||
          command.relatedIssueIris !== undefined
        ) {
          void queryClient.invalidateQueries({
            queryKey: issueKeys.details(),
            predicate: (query) =>
              JSON.stringify(query.queryKey) !==
              JSON.stringify(issueKeys.detail(issueId)),
          })
        }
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

export function useArchiveIssueMutation(
  projectId: number,
  issueId: number
): UseMutationResult<Result<void, IssueError>, unknown, void> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => archiveIssueUseCase.execute(issueId),
    onSuccess: (result) => {
      if (result.ok) {
        queryClient.removeQueries({
          queryKey: issueKeys.detail(issueId),
        })
        queryClient.removeQueries({
          queryKey: issueKeys.comments(issueId),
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

export function useIssueCommentsQuery(
  issueId: number,
  enabled: boolean = true
): UseQueryResult<readonly IssueComment[], IssueError> {
  return useQuery({
    queryKey: issueKeys.comments(issueId),
    enabled,
    queryFn: async () => {
      const result = await listIssueCommentsUseCase.execute(issueId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useCreateIssueCommentMutation(
  issueId: number
): UseMutationResult<
  Result<IssueComment, IssueError>,
  unknown,
  CreateIssueCommentCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: CreateIssueCommentCommand) =>
      createIssueCommentUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.comments(issueId),
        })
      }
    },
  })
}

export function useUpdateIssueCommentMutation(
  issueId: number
): UseMutationResult<
  Result<IssueComment, IssueError>,
  unknown,
  UpdateIssueCommentCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: UpdateIssueCommentCommand) =>
      updateIssueCommentUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.comments(issueId),
        })
      }
    },
  })
}

export function useArchiveIssueCommentMutation(
  issueId: number
): UseMutationResult<Result<void, IssueError>, unknown, number> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (commentId: number) =>
      archiveIssueCommentUseCase.execute(commentId),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.comments(issueId),
        })
      }
    },
  })
}

export function useUploadIssueAttachmentMutation(
  issueId: number
): UseMutationResult<
  Result<IssueAttachment, IssueError>,
  unknown,
  UploadIssueAttachmentCommand
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: UploadIssueAttachmentCommand) =>
      uploadIssueAttachmentUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.detail(issueId),
        })
      }
    },
  })
}

export function useDownloadIssueAttachmentMutation(): UseMutationResult<
  Result<Blob, IssueError>,
  unknown,
  number
> {
  return useMutation({
    mutationFn: (attachmentId: number) =>
      downloadIssueAttachmentUseCase.execute(attachmentId),
  })
}

export function useDeleteIssueAttachmentMutation(
  issueId: number
): UseMutationResult<Result<void, IssueError>, unknown, number> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (attachmentId: number) =>
      deleteIssueAttachmentUseCase.execute(attachmentId),
    onSuccess: (result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.detail(issueId),
        })
      }
    },
  })
}

export function useIssueDetailRealtimeSync(
  projectId: number,
  issueId: number
): void {
  const queryClient = useQueryClient()
  const userId = useUserContext()?.user?.id ?? null
  const canSubscribe =
    userId !== null && userId > 0 && projectId > 0 && issueId > 0

  useMercureSubscription({
    topics: canSubscribe
      ? [buildUserProjectIssuesTopic(userId, projectId)]
      : [],
    enabled: canSubscribe,
    onMessage: (payload) => {
      const record = payload as { "@id"?: string; id?: number } | null
      if (
        !record ||
        record.id === issueId ||
        record["@id"] === `/core-api/issues/${issueId}`
      ) {
        void queryClient.invalidateQueries({
          queryKey: issueKeys.detail(issueId),
        })
      }
    },
  })

  useMercureSubscription({
    topics: canSubscribe
      ? [buildUserIssueCommentsTopic(userId, projectId, issueId)]
      : [],
    enabled: canSubscribe,
    onMessage: () => {
      void queryClient.invalidateQueries({
        queryKey: issueKeys.comments(issueId),
      })
    },
  })

  useMercureSubscription({
    topics: canSubscribe
      ? [buildUserProjectSprintsTopic(userId, projectId)]
      : [],
    enabled: canSubscribe,
    onMessage: () => {
      void queryClient.invalidateQueries({
        queryKey: issueKeys.sprints(projectId),
      })
      void queryClient.invalidateQueries({
        queryKey: issueKeys.detail(issueId),
      })
    },
  })
}
