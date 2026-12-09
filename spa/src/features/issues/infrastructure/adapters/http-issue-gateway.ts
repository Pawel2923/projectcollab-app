import {
  apiClient as defaultApiClient,
  apiFetch as defaultApiFetch,
  apiFetchBlob as defaultApiFetchBlob,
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
  IssueAttachment,
  IssueComment,
  IssueDetail,
  IssueResolution,
  IssueStatus,
  IssueType,
  ProjectSprint,
} from "../../domain/models/issue"
import type {
  CreateIssueCommand,
  CreateIssueCommentCommand,
  CreateIssueSprintCommand,
  CreateIssueStatusCommand,
  CreateIssueTypeCommand,
  CreateProjectSprintCommand,
  IssueGatewayPort,
  ListProjectIssuesQuery,
  UpdateIssueCommand,
  UpdateIssueCommentCommand,
  UpdateIssueStatusCommand,
  UpdateIssueStatusLabelCommand,
  UpdateIssueTypeLabelCommand,
  UpdateSprintStatusCommand,
  UploadIssueAttachmentCommand,
} from "../../domain/ports/issue-gateway.port"
import { buildProjectIssuesSearchParams } from "../../domain/services/issue-query-options"
import type {
  ApiAttachmentDto,
  ApiCommentDto,
  ApiHydraCollectionDto,
  ApiIssueDto,
  ApiIssueSprintDto,
  ApiIssueStatusDto,
  ApiIssueTypeDto,
  ApiResolutionDto,
  ApiSprintDto,
} from "../dto/issue-api.dto"
import { IssueMapper } from "../mappers/issue.mapper"

interface HttpIssueGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
  readonly apiFetch?: typeof defaultApiFetch
  readonly apiFetchBlob?: typeof defaultApiFetchBlob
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
  private readonly blobFetcher: typeof defaultApiFetchBlob

  constructor(dependencies: HttpIssueGatewayDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
    this.fetcher = dependencies.apiFetch ?? defaultApiFetch
    this.blobFetcher = dependencies.apiFetchBlob ?? defaultApiFetchBlob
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

  public async getIssue(
    issueId: number
  ): Promise<Result<IssueDetail, IssueError>> {
    try {
      const response = await this.client.get<ApiIssueDto>(
        `/core-api/issues/${issueId}`
      )
      return ok(IssueMapper.toIssueDetail(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to load issue details"))
    }
  }

  public async updateIssue(
    command: UpdateIssueCommand
  ): Promise<Result<IssueDetail, IssueError>> {
    try {
      const body: Record<string, unknown> = {}

      if (command.title !== undefined) {
        body.title = command.title
      }
      if (command.description !== undefined) {
        body.description = command.description
      }
      if (command.statusId !== undefined) {
        body.status = `/core-api/issue_statuses/${command.statusId}`
      }
      if (command.typeId !== undefined) {
        body.type = `/core-api/issue_types/${command.typeId}`
      }
      if (command.priority !== undefined) {
        body.priority = command.priority
      }
      if (command.resolutionId !== undefined) {
        body.resolution =
          command.resolutionId === null
            ? null
            : `/core-api/resolutions/${command.resolutionId}`
      }
      if (command.startDate !== undefined) {
        body.startDate = command.startDate
      }
      if (command.endDate !== undefined) {
        body.endDate = command.endDate
      }
      if (command.estimatedMinutes !== undefined) {
        body.estimated = command.estimatedMinutes
      }
      if (command.loggedMinutes !== undefined) {
        body.loggedTime = command.loggedMinutes
      }
      if (command.assigneeIris !== undefined) {
        body.assignees = command.assigneeIris
      }
      if (command.parentIssueIri !== undefined) {
        body.parentIssue = command.parentIssueIri
      }
      if (command.relatedIssueIris !== undefined) {
        body.relatedIssues = command.relatedIssueIris
      }

      const response = await this.client.patch<ApiIssueDto>(
        `/core-api/issues/${command.issueId}`,
        body
      )
      return ok(IssueMapper.toIssueDetail(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to update issue"))
    }
  }

  public async archiveIssue(
    issueId: number
  ): Promise<Result<void, IssueError>> {
    try {
      await this.client.patch(`/core-api/issues/${issueId}`, {
        isArchived: true,
      })
      return ok(undefined)
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to archive issue"))
    }
  }

  public async uploadIssueAttachment(
    command: UploadIssueAttachmentCommand
  ): Promise<Result<IssueAttachment, IssueError>> {
    try {
      const formData = new FormData()
      formData.append("file", command.file)
      formData.append("issue", command.issueIri)

      const response = await this.client.post<ApiAttachmentDto>(
        "/core-api/attachments",
        formData
      )
      return ok(IssueMapper.toIssueAttachment(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to upload attachment"))
    }
  }

  public async downloadIssueAttachment(
    attachmentId: number
  ): Promise<Result<Blob, IssueError>> {
    try {
      const blob = await this.blobFetcher(
        `/core-api/attachments/${attachmentId}/download`
      )
      return ok(blob)
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to download attachment"))
    }
  }

  public async deleteIssueAttachment(
    attachmentId: number
  ): Promise<Result<void, IssueError>> {
    try {
      await this.client.delete(`/core-api/attachments/${attachmentId}`)
      return ok(undefined)
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to delete attachment"))
    }
  }

  public async listIssueComments(
    issueId: number
  ): Promise<Result<readonly IssueComment[], IssueError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiCommentDto>
      >(`/core-api/comments?issueId=${issueId}&pagination=false`)
      return ok(IssueMapper.toIssueComments(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to load issue comments"))
    }
  }

  public async createIssueComment(
    command: CreateIssueCommentCommand
  ): Promise<Result<IssueComment, IssueError>> {
    try {
      const response = await this.fetcher<ApiCommentDto>("/core-api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/ld+json" },
        body: {
          content: command.content,
          issue: `/core-api/issues/${command.issueId}`,
        },
      })
      return ok(IssueMapper.toIssueComment(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to create comment"))
    }
  }

  public async updateIssueComment(
    command: UpdateIssueCommentCommand
  ): Promise<Result<IssueComment, IssueError>> {
    try {
      const response = await this.client.patch<ApiCommentDto>(
        `/core-api/comments/${command.commentId}`,
        { content: command.content }
      )
      return ok(IssueMapper.toIssueComment(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to update comment"))
    }
  }

  public async archiveIssueComment(
    commentId: number
  ): Promise<Result<void, IssueError>> {
    try {
      await this.client.patch(`/core-api/comments/${commentId}`, {
        isArchived: true,
      })
      return ok(undefined)
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to delete comment"))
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

  public async archiveProjectSprint(
    sprintId: number
  ): Promise<Result<void, IssueError>> {
    try {
      await this.client.patch(`/core-api/sprints/${sprintId}`, {
        isArchived: true,
      })
      return ok(undefined)
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to archive sprint"))
    }
  }

  public async createIssueSprint(
    command: CreateIssueSprintCommand
  ): Promise<Result<void, IssueError>> {
    try {
      await this.fetcher<ApiIssueSprintDto>("/core-api/issue_sprints", {
        method: "POST",
        headers: { "Content-Type": "application/ld+json" },
        body: {
          issue: command.issueIri,
          sprint: command.sprintIri,
        },
      })
      return ok()
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to assign issue to sprint"))
    }
  }

  public async deleteIssueSprint(
    issueSprintId: number
  ): Promise<Result<void, IssueError>> {
    try {
      await this.client.delete(`/core-api/issue_sprints/${issueSprintId}`)
      return ok()
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to remove issue from sprint"))
    }
  }

  public async listSprintIssues(
    projectId: number,
    sprintIri: string
  ): Promise<Result<readonly BoardIssue[], IssueError>> {
    try {
      const params = new URLSearchParams()
      params.set("projectId", String(projectId))
      params.set("issueSprints.sprint", sprintIri)
      params.set("pagination", "false")
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiIssueDto>
      >(`/core-api/issues?${params.toString()}`)
      return ok(IssueMapper.toBoardIssues(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to load sprint issues"))
    }
  }

  public async listBacklogIssues(
    projectId: number
  ): Promise<Result<readonly BoardIssue[], IssueError>> {
    try {
      const params = new URLSearchParams()
      params.set("projectId", String(projectId))
      params.set("backlog", "true")
      params.set("pagination", "false")
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiIssueDto>
      >(`/core-api/issues?${params.toString()}`)
      return ok(IssueMapper.toBoardIssues(response))
    } catch (error: unknown) {
      return err(mapApiError(error, "Failed to load backlog issues"))
    }
  }
}

export const issueGateway = new HttpIssueGateway()
