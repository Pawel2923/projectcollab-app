import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query"
import { useUserContext } from "@/features/authentication"
import { organizationKeys } from "@/features/organizations"
import {
  buildUserOrganizationProjectsTopic,
  buildUserProjectIssuesTopic,
  buildUserProjectMembersTopic,
  buildUserProjectSprintsTopic,
  buildUserProjectTopic,
  useMercureSubscription,
} from "@/shared/api"
import type { Result } from "@/shared/result"
import type {
  CreateProjectError,
  InviteProjectMemberError,
  ProjectError,
  RemoveProjectImageError,
  UploadProjectImageError,
} from "../../domain/errors/project-error"
import {
  DEFAULT_PROJECTS_PAGE_SIZE,
  type PaginatedProjects,
  type Project,
  type ProjectAssignableRole,
  type ProjectImageMetadata,
  type ProjectMember,
  type ProjectOverviewSnapshot,
} from "../../domain/models/project"
import type {
  CreateProjectCommand,
  RemoveProjectImageCommand,
  UploadProjectImageCommand,
} from "../../domain/ports/project-gateway.port"
import type { ArchiveProjectInput } from "../../application/use-cases/archive-project.use-case"
import { archiveProjectUseCase } from "../../application/use-cases/archive-project.use-case"
import type { InviteProjectMemberInput } from "../../application/use-cases/invite-project-member.use-case"
import { inviteProjectMemberUseCase } from "../../application/use-cases/invite-project-member.use-case"
import { removeProjectImageUseCase } from "../../application/use-cases/remove-project-image.use-case"
import type { RemoveProjectMemberInput } from "../../application/use-cases/remove-project-member.use-case"
import { removeProjectMemberUseCase } from "../../application/use-cases/remove-project-member.use-case"
import type { UpdateProjectMemberRoleInput } from "../../application/use-cases/update-project-member-role.use-case"
import { updateProjectMemberRoleUseCase } from "../../application/use-cases/update-project-member-role.use-case"
import type { UpdateProjectNameInput } from "../../application/use-cases/update-project-name.use-case"
import { updateProjectNameUseCase } from "../../application/use-cases/update-project-name.use-case"
import { uploadProjectImageUseCase } from "../../application/use-cases/upload-project-image.use-case"
import { projectKeys } from "../../application/project-keys"
import { createProjectUseCase } from "../../application/use-cases/create-project.use-case"
import { getProjectOverviewUseCase } from "../../application/use-cases/get-project-overview.use-case"
import { getProjectUseCase } from "../../application/use-cases/get-project.use-case"
import { listOrganizationProjectsUseCase } from "../../application/use-cases/list-organization-projects.use-case"
import { listProjectMembersUseCase } from "../../application/use-cases/list-project-members.use-case"

export function useOrganizationProjectsQuery(
  organizationId: number,
  page: number,
  itemsPerPage: number = DEFAULT_PROJECTS_PAGE_SIZE
): UseQueryResult<PaginatedProjects, ProjectError> {
  return useQuery({
    queryKey: projectKeys.list(organizationId, page, itemsPerPage),
    queryFn: async () => {
      const result = await listOrganizationProjectsUseCase.execute({
        organizationId,
        page,
        itemsPerPage,
      })
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useProjectQuery(
  projectId: number
): UseQueryResult<Project, ProjectError> {
  return useQuery({
    queryKey: projectKeys.detail(projectId),
    queryFn: async () => {
      const result = await getProjectUseCase.execute(projectId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
    retry: (failureCount, error) => {
      if (error.kind === "not_found" || error.kind === "forbidden") {
        return false
      }
      return failureCount < 1
    },
  })
}

export function useProjectMembersQuery(
  projectId: number,
  enabled: boolean = true
): UseQueryResult<readonly ProjectMember[], ProjectError> {
  return useQuery({
    queryKey: projectKeys.members(projectId),
    enabled,
    queryFn: async () => {
      const result = await listProjectMembersUseCase.execute(projectId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useProjectOverviewQuery(
  projectId: number
): UseQueryResult<ProjectOverviewSnapshot, ProjectError> {
  return useQuery({
    queryKey: projectKeys.overview(projectId),
    queryFn: async () => {
      const result = await getProjectOverviewUseCase.execute(projectId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
  })
}

export function useCreateProjectMutation(): UseMutationResult<
  Result<Project, CreateProjectError>,
  unknown,
  CreateProjectCommand
> {
  return useMutation({
    mutationFn: (command: CreateProjectCommand) =>
      createProjectUseCase.execute(command),
  })
}

export function useUpdateProjectNameMutation(): UseMutationResult<
  Result<Project, ProjectError>,
  unknown,
  UpdateProjectNameInput
> {
  return useMutation({
    mutationFn: (input) => updateProjectNameUseCase.execute(input),
  })
}

export function useArchiveProjectMutation(): UseMutationResult<
  Result<void, ProjectError>,
  unknown,
  ArchiveProjectInput
> {
  return useMutation({
    mutationFn: (input) => archiveProjectUseCase.execute(input),
  })
}

export function useUpdateProjectMemberRoleMutation(): UseMutationResult<
  Result<ProjectMember, ProjectError>,
  unknown,
  UpdateProjectMemberRoleInput & { readonly role: ProjectAssignableRole }
> {
  return useMutation({
    mutationFn: (input) => updateProjectMemberRoleUseCase.execute(input),
  })
}

export function useInviteProjectMemberMutation(): UseMutationResult<
  Result<ProjectMember, InviteProjectMemberError>,
  unknown,
  InviteProjectMemberInput
> {
  return useMutation({
    mutationFn: (input) => inviteProjectMemberUseCase.execute(input),
  })
}

export function useRemoveProjectMemberMutation(): UseMutationResult<
  Result<void, ProjectError>,
  unknown,
  RemoveProjectMemberInput
> {
  return useMutation({
    mutationFn: (input) => removeProjectMemberUseCase.execute(input),
  })
}

export function useUploadProjectImageMutation(): UseMutationResult<
  Result<ProjectImageMetadata, UploadProjectImageError>,
  unknown,
  UploadProjectImageCommand
> {
  return useMutation({
    mutationFn: (command: UploadProjectImageCommand) =>
      uploadProjectImageUseCase.execute(command),
  })
}

export function useRemoveProjectImageMutation(): UseMutationResult<
  Result<void, RemoveProjectImageError>,
  unknown,
  RemoveProjectImageCommand
> {
  return useMutation({
    mutationFn: (command: RemoveProjectImageCommand) =>
      removeProjectImageUseCase.execute(command),
  })
}

export function useOrganizationProjectsRealtimeSync(
  organizationId: number,
  enabled: boolean = true
): void {
  const queryClient = useQueryClient()
  const userId = useUserContext()?.user?.id ?? null
  const canSubscribe = enabled && userId !== null && userId > 0

  useMercureSubscription({
    topics: canSubscribe
      ? [buildUserOrganizationProjectsTopic(userId, organizationId)]
      : [],
    enabled: canSubscribe,
    onMessage: () => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.lists(),
      })
      void queryClient.invalidateQueries({
        queryKey: organizationKeys.recentProjects(organizationId),
      })
    },
  })
}

export function useProjectOverviewRealtimeSync(
  projectId: number,
  enabled: boolean = true
): void {
  const queryClient = useQueryClient()
  const userId = useUserContext()?.user?.id ?? null
  const canSubscribe = enabled && userId !== null && userId > 0

  useMercureSubscription({
    topics: canSubscribe
      ? [
          buildUserProjectTopic(userId, projectId),
          buildUserProjectIssuesTopic(userId, projectId),
          buildUserProjectSprintsTopic(userId, projectId),
        ]
      : [],
    enabled: canSubscribe,
    onMessage: () => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.detail(projectId),
      })
      void queryClient.invalidateQueries({
        queryKey: projectKeys.overview(projectId),
      })
    },
  })
}

export function useProjectMembersRealtimeSync(
  projectId: number,
  enabled: boolean = true
): void {
  const queryClient = useQueryClient()
  const userId = useUserContext()?.user?.id ?? null
  const canSubscribe = enabled && userId !== null && userId > 0

  useMercureSubscription({
    topics: canSubscribe
      ? [buildUserProjectMembersTopic(userId, projectId)]
      : [],
    enabled: canSubscribe,
    onMessage: () => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.members(projectId),
      })
    },
  })
}
