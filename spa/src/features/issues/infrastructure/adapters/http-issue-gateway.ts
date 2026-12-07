import {
  apiClient as defaultApiClient,
  apiFetch as defaultApiFetch,
  isApiError,
} from "@/shared/api"
import { err, ok, type Result } from "@/shared/result"
import {
  createConflictIssueError,
  createForbiddenIssueError,
  createIssueNotFoundError,
  createIssueValidationError,
  createTooManyRequestsIssueError,
  createUnexpectedIssueError,
  type IssueError,
} from "../../domain/errors/issue-error"
import type {
  BoardIssue,
  IssueResolution,
  IssueStatus,
  IssueType,
  ProjectSprint,
} from "../../domain/models/issue"
import type {
  CreateIssueCommand,
  CreateIssueStatusCommand,
  CreateIssueTypeCommand,
  CreateProjectSprintCommand,
  IssueGatewayPort,
  ListProjectIssuesQuery,
  UpdateIssueStatusCommand,
  UpdateIssueStatusLabelCommand,
  UpdateIssueTypeLabelCommand,
  UpdateSprintStatusCommand,
} from "../../domain/ports/issue-gateway.port"
import { buildProjectIssuesSearchParams } from "../../domain/services/issue-query-options"
import type {
  ApiHydraCollectionDto,
  ApiIssueDto,
  ApiIssueStatusDto,
  ApiIssueTypeDto,
  ApiResolutionDto,
  ApiSprintDto,
} from "../dto/issue-api.dto"
import { IssueMapper } from "../mappers/issue.mapper"

interface HttpIssueGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
  readonly apiFetch?: typeof defaultApiFetch
}

function mapApiError(error: unknown, fallbackMessage: string): IssueError {
  if (isApiError(error)) {
    if (error.status === 403) {
      return createForbiddenIssueError(error.message)
    }
    if (error.status === 404) {
      return createIssueNotFoundError(error.message)
    }
    if (error.status === 409) {
      return createConflictIssueError(error.message)
    }
    if (error.status === 422) {
      return createIssueValidationError(error.violations, error.message)
    }
    if (error.status === 429) {
      return createTooManyRequestsIssueError(error.message)
    }
    return createUnexpectedIssueError(error.message)
  }

  if (error instanceof Error) {
    return createUnexpectedIssueError(error.message)
  }

  return createUnexpectedIssueError(fallbackMessage)
}

export class HttpIssueGateway implements IssueGatewayPort {
  private readonly client: typeof defaultApiClient
  private readonly fetcher: typeof defaultApiFetch

  constructor(dependencies: HttpIssueGatewayDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
    this.fetcher = dependencies.apiFetch ?? defaultApiFetch
  }

  public async listProjectIssues(
    query: ListProjectIssuesQuery
  ): Promise<Result<readonly BoardIssue[], IssueError>> {
    try {
      const searchParams = buildProjectIssuesSearchParams(
        query.projectId,
        query.sortOptions,
        query.filterOptions
      )
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiIssueDto>
      >(`/core-api/issues?${searchParams.toString()}`)
      return ok(IssueMapper.toBoardIssues(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to load project issues"))
    }
  }

  public async createIssue(
    command: CreateIssueCommand
  ): Promise<Result<BoardIssue, IssueError>> {
    try {
      const body: Record<string, unknown> = {
        title: command.title,
        priority: command.priority,
        status: `/core-api/issue_statuses/${command.statusId}`,
        type: `/core-api/issue_types/${command.typeId}`,
        project: `/core-api/projects/${command.projectId}`,
      }

      if (command.description) {
        body.description = command.description
      }
      if (command.parentIssueIri) {
        body.parentIssue = command.parentIssueIri
      }
      if (command.relatedIssueIris && command.relatedIssueIris.length > 0) {
        body.relatedIssues = command.relatedIssueIris
      }

      const response = await this.fetcher<ApiIssueDto>("/core-api/issues", {
        method: "POST",
        headers: { "Content-Type": "application/ld+json" },
        body,
      })
      return ok(IssueMapper.toBoardIssue(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to create issue"))
    }
  }

  public async updateIssueStatus(
    command: UpdateIssueStatusCommand
  ): Promise<Result<BoardIssue, IssueError>> {
    try {
      const response = await this.client.patch<ApiIssueDto>(
        `/core-api/issues/${command.issueId}`,
        {
          status: `/core-api/issue_statuses/${command.statusId}`,
        }
      )
      return ok(IssueMapper.toBoardIssue(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to update issue status"))
    }
  }

  public async listIssueStatuses(
    projectId: number
  ): Promise<Result<readonly IssueStatus[], IssueError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiIssueStatusDto>
      >(`/core-api/issue_statuses?project=${projectId}&pagination=false`)
      return ok(IssueMapper.toIssueStatuses(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to load issue statuses"))
    }
  }

  public async createIssueStatus(
    command: CreateIssueStatusCommand
  ): Promise<Result<IssueStatus, IssueError>> {
    try {
      const response = await this.fetcher<ApiIssueStatusDto>(
        "/core-api/issue_statuses",
        {
          method: "POST",
          headers: { "Content-Type": "application/ld+json" },
          body: {
            value: command.value,
            project: `/core-api/projects/${command.projectId}`,
          },
        }
      )
      return ok(IssueMapper.toIssueStatus(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to create issue status"))
    }
  }

  public async updateIssueStatusLabel(
    command: UpdateIssueStatusLabelCommand
  ): Promise<Result<IssueStatus, IssueError>> {
    try {
      const response = await this.client.patch<ApiIssueStatusDto>(
        `/core-api/issue_statuses/${command.statusId}`,
        { value: command.value }
      )
      return ok(IssueMapper.toIssueStatus(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to update issue status"))
    }
  }

  public async deleteIssueStatus(
    statusId: number
  ): Promise<Result<void, IssueError>> {
    try {
      await this.client.delete(`/core-api/issue_statuses/${statusId}`)
      return ok(undefined)
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to delete issue status"))
    }
  }

  public async listIssueTypes(
    projectId: number
  ): Promise<Result<readonly IssueType[], IssueError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiIssueTypeDto>
      >(`/core-api/issue_types?project=${projectId}&pagination=false`)
      return ok(IssueMapper.toIssueTypes(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to load issue types"))
    }
  }

  public async createIssueType(
    command: CreateIssueTypeCommand
  ): Promise<Result<IssueType, IssueError>> {
    try {
      const response = await this.fetcher<ApiIssueTypeDto>(
        "/core-api/issue_types",
        {
          method: "POST",
          headers: { "Content-Type": "application/ld+json" },
          body: {
            value: command.value,
            project: `/core-api/projects/${command.projectId}`,
          },
        }
      )
      return ok(IssueMapper.toIssueType(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to create issue type"))
    }
  }

  public async updateIssueTypeLabel(
    command: UpdateIssueTypeLabelCommand
  ): Promise<Result<IssueType, IssueError>> {
    try {
      const response = await this.client.patch<ApiIssueTypeDto>(
        `/core-api/issue_types/${command.typeId}`,
        { value: command.value }
      )
      return ok(IssueMapper.toIssueType(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to update issue type"))
    }
  }

  public async deleteIssueType(
    typeId: number
  ): Promise<Result<void, IssueError>> {
    try {
      await this.client.delete(`/core-api/issue_types/${typeId}`)
      return ok(undefined)
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to delete issue type"))
    }
  }

  public async listIssueResolutions(
    projectId: number
  ): Promise<Result<readonly IssueResolution[], IssueError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiResolutionDto>
      >(`/core-api/resolutions?project=${projectId}&pagination=false`)
      return ok(IssueMapper.toIssueResolutions(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to load issue resolutions"))
    }
  }

  public async listProjectSprints(
    projectId: number
  ): Promise<Result<readonly ProjectSprint[], IssueError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiSprintDto>
      >(`/core-api/sprints?project=${projectId}&pagination=false`)
      return ok(IssueMapper.toProjectSprints(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to load project sprints"))
    }
  }

  public async createProjectSprint(
    command: CreateProjectSprintCommand
  ): Promise<Result<ProjectSprint, IssueError>> {
    try {
      const body: Record<string, unknown> = {
        name: command.name,
        startDate: command.startDate,
        endDate: command.endDate,
        status: "created",
        isArchived: false,
        project: `/core-api/projects/${command.projectId}`,
      }
      if (command.goal) {
        body.goal = command.goal
      }

      const response = await this.fetcher<ApiSprintDto>("/core-api/sprints", {
        method: "POST",
        headers: { "Content-Type": "application/ld+json" },
        body,
      })
      return ok(IssueMapper.toProjectSprint(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to create sprint"))
    }
  }

  public async updateSprintStatus(
    command: UpdateSprintStatusCommand
  ): Promise<Result<ProjectSprint, IssueError>> {
    try {
      const response = await this.client.patch<ApiSprintDto>(
        `/core-api/sprints/${command.sprintId}`,
        { status: command.status }
      )
      return ok(IssueMapper.toProjectSprint(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to update sprint status"))
    }
  }
}

export const issueGateway = new HttpIssueGateway()
