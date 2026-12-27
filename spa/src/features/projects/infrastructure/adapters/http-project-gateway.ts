import {
  apiClient as defaultApiClient,
  apiFetch as defaultApiFetch,
  isApiError,
} from "@/shared/api"
import { err, ok, type Result } from "@/shared/result"
import {
  createAnimatedProjectImageNotSupportedError,
  createForbiddenProjectError,
  createInvalidProjectImageAspectRatioError,
  createInvalidProjectImageDimensionsError,
  createInvalidProjectImageTypeError,
  createProjectImageTooLargeError,
  createProjectMemberAlreadyExistsError,
  createProjectNotFoundError,
  createProjectValidationError,
  createTooManyRequestsProjectError,
  createUnexpectedProjectError,
  type CreateProjectError,
  type InviteProjectMemberError,
  type ProjectError,
  type RemoveProjectImageError,
  type UploadProjectImageError,
} from "../../domain/errors/project-error"
import type {
  PaginatedProjects,
  Project,
  ProjectAssignableRole,
  ProjectImageMetadata,
  ProjectMember,
  ProjectOverviewSnapshot,
} from "../../domain/models/project"
import type {
  CreateProjectCommand,
  InviteProjectMemberCommand,
  ListOrganizationProjectsParams,
  ProjectGatewayPort,
  RemoveProjectImageCommand,
  UpdateProjectMemberRoleCommand,
  UpdateProjectNameCommand,
  UploadProjectImageCommand,
} from "../../domain/ports/project-gateway.port"
import type {
  ApiHydraCollectionDto,
  ApiProjectDto,
  ApiProjectImageResponseDto,
  ApiProjectIssueDto,
  ApiProjectIssueStatusDto,
  ApiProjectMemberDto,
  ApiProjectRoleDto,
  ApiProjectSprintDto,
} from "../dto/project-api.dto"
import { ProjectMapper } from "../mappers/project.mapper"

interface HttpProjectGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
  readonly apiFetch?: typeof defaultApiFetch
}

function mapUploadImageError(error: unknown): UploadProjectImageError {
  if (isApiError(error)) {
    if (error.status === 403) {
      return createForbiddenProjectError(error.message)
    }
    if (error.status === 404) {
      return createProjectNotFoundError(error.message)
    }
    if (error.status === 413) {
      return createProjectImageTooLargeError(error.message)
    }
    if (error.status === 415) {
      return createInvalidProjectImageTypeError(error.message)
    }
    if (error.status === 429) {
      return createTooManyRequestsProjectError(error.message)
    }

    const bodyErrorCode =
      typeof error.data === "object" &&
      error.data !== null &&
      "error" in error.data &&
      typeof (error.data as { error?: unknown }).error === "string"
        ? (error.data as { error: string }).error
        : undefined

    switch (bodyErrorCode) {
      case "IMAGE_FILE_TOO_LARGE":
        return createProjectImageTooLargeError(error.message)
      case "IMAGE_UNSUPPORTED_TYPE":
      case "IMAGE_EMPTY_FILE":
        return createInvalidProjectImageTypeError(error.message)
      case "IMAGE_INVALID_ASPECT_RATIO":
        return createInvalidProjectImageAspectRatioError(error.message)
      case "IMAGE_DIMENSIONS_TOO_LARGE":
        return createInvalidProjectImageDimensionsError(error.message)
      case "IMAGE_ANIMATED_NOT_SUPPORTED":
        return createAnimatedProjectImageNotSupportedError(error.message)
      default:
        return createUnexpectedProjectError(error.message)
    }
  }

  return createUnexpectedProjectError(
    error instanceof Error ? error.message : "Failed to upload project image"
  )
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

function mapInviteMemberApiError(
  error: unknown,
  fallbackMessage: string
): InviteProjectMemberError {
  if (isApiError(error)) {
    if (error.status === 403) {
      return createForbiddenProjectError(error.message)
    }
    if (
      error.status === 409 ||
      (error.status === 400 &&
        error.message.toLowerCase().includes("already a member"))
    ) {
      return createProjectMemberAlreadyExistsError(error.message)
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
          ...(command.locale !== undefined ? { locale: command.locale } : {}),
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

  private async resolveProjectRoleIri(
    roleValue: ProjectAssignableRole
  ): Promise<string | null> {
    const rolesResponse = await this.client.get<
      ApiHydraCollectionDto<ApiProjectRoleDto>
    >("/core-api/project_roles?pagination=false")
    const roles = rolesResponse.member ?? rolesResponse["hydra:member"] ?? []
    const role = roles.find((candidate) => candidate.value === roleValue)
    return typeof role?.["@id"] === "string" ? role["@id"] : null
  }

  public async updateProjectMemberRole(
    command: UpdateProjectMemberRoleCommand
  ): Promise<Result<ProjectMember, ProjectError>> {
    try {
      const roleIri = await this.resolveProjectRoleIri(command.role)

      if (!roleIri) {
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
          body: { role: roleIri },
        }
      )
      return ok(ProjectMapper.toProjectMember(response))
    } catch (error: unknown) {
      return err(
        mapCommonApiError(error, "Failed to update project member role")
      )
    }
  }

  public async inviteProjectMember(
    command: InviteProjectMemberCommand
  ): Promise<Result<ProjectMember, InviteProjectMemberError>> {
    try {
      const roleIri = await this.resolveProjectRoleIri(command.role)

      if (!roleIri) {
        return err(
          createUnexpectedProjectError(
            `Project role "${command.role}" was not found`
          )
        )
      }

      const response = await this.fetcher<ApiProjectMemberDto>(
        "/core-api/project_members",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/ld+json",
          },
          body: {
            project: `/core-api/projects/${command.projectId}`,
            member: `/core-api/users/${command.userId}`,
            role: roleIri,
          },
        }
      )
      return ok(ProjectMapper.toProjectMember(response))
    } catch (error: unknown) {
      return err(
        mapInviteMemberApiError(error, "Failed to invite project member")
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

  public async uploadProjectImage(
    command: UploadProjectImageCommand
  ): Promise<Result<ProjectImageMetadata, UploadProjectImageError>> {
    try {
      const formData = new FormData()
      formData.append(
        "file",
        command.file,
        command.fileName ??
          (command.file instanceof File ? command.file.name : "image.webp")
      )

      const response = await this.client.post<ApiProjectImageResponseDto>(
        `/core-api/projects/${command.projectId}/image`,
        formData
      )

      return ok(
        Object.freeze({
          id: response.id,
          imageVersion: response.imageVersion,
          imageUrl: response.imageUrl,
        })
      )
    } catch (error: unknown) {
      return err(mapUploadImageError(error))
    }
  }

  public async removeProjectImage(
    command: RemoveProjectImageCommand
  ): Promise<Result<void, RemoveProjectImageError>> {
    try {
      await this.client.delete(`/core-api/projects/${command.projectId}/image`)
      return ok()
    } catch (error: unknown) {
      if (isApiError(error)) {
        if (error.status === 403) {
          return err(createForbiddenProjectError(error.message))
        }
        if (error.status === 404) {
          return err(createProjectNotFoundError(error.message))
        }
        if (error.status === 429) {
          return err(createTooManyRequestsProjectError(error.message))
        }
        return err(createUnexpectedProjectError(error.message))
      }
      return err(
        createUnexpectedProjectError(
          error instanceof Error
            ? error.message
            : "Failed to remove project image"
        )
      )
    }
  }

  public async getProjectOverviewSnapshot(
    projectId: number
  ): Promise<Result<ProjectOverviewSnapshot, ProjectError>> {
    try {
      const [issuesResponse, statusesResponse, sprintsResponse] =
        await Promise.all([
          this.client.get<ApiHydraCollectionDto<ApiProjectIssueDto>>(
            `/core-api/issues?projectId=${projectId}&pagination=false`
          ),
          this.client.get<ApiHydraCollectionDto<ApiProjectIssueStatusDto>>(
            `/core-api/issue_statuses?project=${projectId}&pagination=false`
          ),
          this.client.get<ApiHydraCollectionDto<ApiProjectSprintDto>>(
            `/core-api/sprints?project=${projectId}&pagination=false`
          ),
        ])

      return ok(
        ProjectMapper.toOverviewSnapshot(
          issuesResponse,
          statusesResponse,
          sprintsResponse
        )
      )
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to load project overview"))
    }
  }
}

export const projectGateway = new HttpProjectGateway()
