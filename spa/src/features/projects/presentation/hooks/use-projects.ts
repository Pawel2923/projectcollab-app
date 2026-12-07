import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query"
import { organizationKeys } from "@/features/organizations"
import { useMercureSubscription } from "@/shared/api"
import type { Result } from "@/shared/result"
import type {
  CreateProjectError,
  ProjectError,
} from "../../domain/errors/project-error"
import {
  DEFAULT_PROJECTS_PAGE_SIZE,
  type PaginatedProjects,
  type Project,
  type ProjectMember,
  type ProjectOverviewSnapshot,
} from "../../domain/models/project"
import type { CreateProjectCommand } from "../../domain/ports/project-gateway.port"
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

export function useOrganizationProjectsRealtimeSync(
  organizationId: number,
  enabled: boolean = true
): void {
  const queryClient = useQueryClient()

  useMercureSubscription({
    topics: ["/projects"],
    enabled,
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

  useMercureSubscription({
    topics: ["/projects", "/issues"],
    enabled,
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
