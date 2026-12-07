import {
  apiClient as defaultApiClient,
  apiFetch as defaultApiFetch,
  isApiError,
} from "@/shared/api"
import { err, ok, type Result } from "@/shared/result"
import {
  createForbiddenProjectError,
  createProjectNotFoundError,
  createProjectValidationError,
  createTooManyRequestsProjectError,
  createUnexpectedProjectError,
  type CreateProjectError,
  type ProjectError,
} from "../../domain/errors/project-error"
import type {
  PaginatedProjects,
  Project,
  ProjectMember,
  ProjectOverviewSnapshot,
} from "../../domain/models/project"
import type {
  CreateProjectCommand,
  ListOrganizationProjectsParams,
  ProjectGatewayPort,
  UpdateProjectMemberRoleCommand,
  UpdateProjectNameCommand,
} from "../../domain/ports/project-gateway.port"
import type {
  ApiHydraCollectionDto,
  ApiProjectDto,
  ApiProjectIssueDto,
  ApiProjectIssueStatusDto,
  ApiProjectMemberDto,
  ApiProjectRoleDto,
} from "../dto/project-api.dto"
import { ProjectMapper } from "../mappers/project.mapper"

interface HttpProjectGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
  readonly apiFetch?: typeof defaultApiFetch
}

function mapCommonApiError(
  error: unknown,
  fallbackMessage: string
): ProjectError {
  if (isApiError(error)) {
    if (error.status === 403) {
      return createForbiddenProjectError(error.message)
    }
    if (error.status === 404) {
      return createProjectNotFoundError(error.message)
    }
    if (error.status === 422) {
      return createProjectValidationError(error.violations, error.message)
    }
    if (error.status === 429) {
      return createTooManyRequestsProjectError(error.message)
    }
    return createUnexpectedProjectError(error.message)
  }

  if (error instanceof Error) {
    return createUnexpectedProjectError(error.message)
  }

  return createUnexpectedProjectError(fallbackMessage)
}

export class HttpProjectGateway implements ProjectGatewayPort {
  private readonly client: typeof defaultApiClient
  private readonly fetcher: typeof defaultApiFetch

  constructor(dependencies: HttpProjectGatewayDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
    this.fetcher = dependencies.apiFetch ?? defaultApiFetch
  }

  public async getProject(
    projectId: number
  ): Promise<Result<Project, ProjectError>> {
    try {
      const response = await this.client.get<ApiProjectDto>(
        `/core-api/projects/${projectId}`
      )
      return ok(ProjectMapper.toProject(response))
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to load project"))
    }
  }

  public async listOrganizationProjects(
    params: ListOrganizationProjectsParams
  ): Promise<Result<PaginatedProjects, ProjectError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiProjectDto>
      >(
        `/core-api/projects?organizationId=${params.organizationId}&page=${params.page}&itemsPerPage=${params.itemsPerPage}`
      )
      return ok(
        ProjectMapper.toPaginatedProjects(
          response,
          params.page,
          params.itemsPerPage
        )
      )
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to load projects"))
    }
  }

  public async listProjectMembers(
    projectId: number
  ): Promise<Result<readonly ProjectMember[], ProjectError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiProjectMemberDto>
      >(`/core-api/project_members?projectId=${projectId}&pagination=false`)
      return ok(ProjectMapper.toProjectMembers(response))
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to load project members"))
    }
  }

  public async createProject(
    command: CreateProjectCommand
  ): Promise<Result<Project, CreateProjectError>> {
    try {
      const response = await this.fetcher<ApiProjectDto>("/core-api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/ld+json",
        },
        body: {
          name: command.name,
          organization: `/core-api/organizations/${command.organizationId}`,
        },
      })
      return ok(ProjectMapper.toProject(response))
    } catch (error: unknown) {
      if (isApiError(error)) {
        if (error.status === 422) {
          return err(
            createProjectValidationError(error.violations, error.message)
          )
        }
        if (error.status === 403) {
          return err(createForbiddenProjectError(error.message))
        }
        return err(createUnexpectedProjectError(error.message))
      }
      return err(
        createUnexpectedProjectError(
          error instanceof Error ? error.message : "Failed to create project"
        )
      )
    }
  }

  public async updateProjectName(
    command: UpdateProjectNameCommand
  ): Promise<Result<Project, ProjectError>> {
    try {
      const response = await this.fetcher<ApiProjectDto>(
        `/core-api/projects/${command.projectId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/merge-patch+json",
          },
          body: { name: command.name },
        }
      )
      return ok(ProjectMapper.toProject(response))
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to update project name"))
    }
  }

  public async archiveProject(
    projectId: number
  ): Promise<Result<void, ProjectError>> {
    try {
      await this.fetcher<void>(`/core-api/projects/${projectId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/merge-patch+json",
        },
        body: { isArchived: true },
      })
      return ok(undefined)
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to archive project"))
    }
  }

  public async updateProjectMemberRole(
    command: UpdateProjectMemberRoleCommand
  ): Promise<Result<ProjectMember, ProjectError>> {
    try {
      const rolesResponse = await this.client.get<
        ApiHydraCollectionDto<ApiProjectRoleDto>
      >("/core-api/project_roles?pagination=false")
      const roles = rolesResponse.member ?? rolesResponse["hydra:member"] ?? []
      const role = roles.find((candidate) => candidate.value === command.role)

      if (!role || typeof role["@id"] !== "string") {
        return err(
          createUnexpectedProjectError(
            `Project role "${command.role}" was not found`
          )
        )
      }

      const response = await this.fetcher<ApiProjectMemberDto>(
        `/core-api/project_members/${command.memberId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/merge-patch+json",
          },
          body: { role: role["@id"] },
        }
      )
      return ok(ProjectMapper.toProjectMember(response))
    } catch (error: unknown) {
      return err(
        mapCommonApiError(error, "Failed to update project member role")
      )
    }
  }

  public async removeProjectMember(
    memberId: number
  ): Promise<Result<void, ProjectError>> {
    try {
      await this.fetcher<void>(`/core-api/project_members/${memberId}`, {
        method: "DELETE",
      })
      return ok(undefined)
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to remove project member"))
    }
  }

  public async getProjectOverviewSnapshot(
    projectId: number
  ): Promise<Result<ProjectOverviewSnapshot, ProjectError>> {
    try {
      const [issuesResponse, statusesResponse] = await Promise.all([
        this.client.get<ApiHydraCollectionDto<ApiProjectIssueDto>>(
          `/core-api/issues?projectId=${projectId}&pagination=false`
        ),
        this.client.get<ApiHydraCollectionDto<ApiProjectIssueStatusDto>>(
          `/core-api/issue_statuses?project=${projectId}&pagination=false`
        ),
      ])

      return ok(
        ProjectMapper.toOverviewSnapshot(issuesResponse, statusesResponse)
      )
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to load project overview"))
    }
  }
}

export const projectGateway = new HttpProjectGateway()
