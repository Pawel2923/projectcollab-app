import type { UtcIsoString } from "@/shared/datetime"
import type { Result } from "@/shared/result"
import type { IssueError } from "../errors/issue-error"
import type {
  BoardIssue,
  IssueAttachment,
  IssueComment,
  IssueDetail,
  IssueFilterOption,
  IssuePriority,
  IssueResolution,
  IssueSortOption,
  IssueStatus,
  IssueType,
  ProjectSprint,
  SprintStatus,
} from "../models/issue"

export interface ListProjectIssuesQuery {
  readonly projectId: number
  readonly sortOptions?: readonly IssueSortOption[]
  readonly filterOptions?: readonly IssueFilterOption[]
}

export interface CreateIssueCommand {
  readonly projectId: number
  readonly title: string
  readonly description?: string
  readonly priority: IssuePriority
  readonly statusId: number
  readonly typeId: number
  readonly parentIssueIri?: string
  readonly relatedIssueIris?: readonly string[]
}

export interface UpdateIssueStatusCommand {
  readonly issueId: number
  readonly statusId: number
}

export interface UpdateIssueCommand {
  readonly issueId: number
  readonly title?: string
  readonly description?: string | null
  readonly statusId?: number
  readonly typeId?: number
  readonly priority?: IssuePriority
  readonly resolutionId?: number | null
  readonly startDate?: UtcIsoString | null
  readonly endDate?: UtcIsoString | null
  readonly estimatedMinutes?: number | null
  readonly loggedMinutes?: number | null
  readonly assigneeIris?: readonly string[]
  readonly parentIssueIri?: string | null
  readonly relatedIssueIris?: readonly string[]
}

export interface UploadIssueAttachmentCommand {
  readonly issueId: number
  readonly issueIri: string
  readonly file: File
}

export interface CreateIssueCommentCommand {
  readonly issueId: number
  readonly content: string
}

export interface UpdateIssueCommentCommand {
  readonly commentId: number
  readonly content: string
}

export interface CreateIssueStatusCommand {
  readonly projectId: number
  readonly value: string
}

export interface UpdateIssueStatusLabelCommand {
  readonly statusId: number
  readonly value: string
}

export interface CreateIssueTypeCommand {
  readonly projectId: number
  readonly value: string
}

export interface UpdateIssueTypeLabelCommand {
  readonly typeId: number
  readonly value: string
}

export interface CreateProjectSprintCommand {
  readonly projectId: number
  readonly name: string
  readonly goal?: string | null
  readonly startDate: UtcIsoString
  readonly endDate: UtcIsoString
}

export interface UpdateSprintStatusCommand {
  readonly sprintId: number
  readonly status: SprintStatus
}

export interface CreateIssueSprintCommand {
  readonly issueIri: string
  readonly sprintIri: string
}

export interface IssueSprintAssignmentGatewayPort {
  listProjectIssues(
    query: ListProjectIssuesQuery
  ): Promise<Result<readonly BoardIssue[], IssueError>>
  createIssueSprint(
    command: CreateIssueSprintCommand
  ): Promise<Result<void, IssueError>>
  deleteIssueSprint(issueSprintId: number): Promise<Result<void, IssueError>>
}

export interface IssueGatewayPort extends IssueSprintAssignmentGatewayPort {
  getIssue(issueId: number): Promise<Result<IssueDetail, IssueError>>
  createIssue(
    command: CreateIssueCommand
  ): Promise<Result<BoardIssue, IssueError>>
  updateIssue(
    command: UpdateIssueCommand
  ): Promise<Result<IssueDetail, IssueError>>
  updateIssueStatus(
    command: UpdateIssueStatusCommand
  ): Promise<Result<BoardIssue, IssueError>>
  archiveIssue(issueId: number): Promise<Result<void, IssueError>>
  uploadIssueAttachment(
    command: UploadIssueAttachmentCommand
  ): Promise<Result<IssueAttachment, IssueError>>
  downloadIssueAttachment(
    attachmentId: number
  ): Promise<Result<Blob, IssueError>>
  deleteIssueAttachment(attachmentId: number): Promise<Result<void, IssueError>>
  listIssueComments(
    issueId: number
  ): Promise<Result<readonly IssueComment[], IssueError>>
  createIssueComment(
    command: CreateIssueCommentCommand
  ): Promise<Result<IssueComment, IssueError>>
  updateIssueComment(
    command: UpdateIssueCommentCommand
  ): Promise<Result<IssueComment, IssueError>>
  archiveIssueComment(commentId: number): Promise<Result<void, IssueError>>
  listIssueStatuses(
    projectId: number
  ): Promise<Result<readonly IssueStatus[], IssueError>>
  createIssueStatus(
    command: CreateIssueStatusCommand
  ): Promise<Result<IssueStatus, IssueError>>
  updateIssueStatusLabel(
    command: UpdateIssueStatusLabelCommand
  ): Promise<Result<IssueStatus, IssueError>>
  deleteIssueStatus(statusId: number): Promise<Result<void, IssueError>>
  listIssueTypes(
    projectId: number
  ): Promise<Result<readonly IssueType[], IssueError>>
  createIssueType(
    command: CreateIssueTypeCommand
  ): Promise<Result<IssueType, IssueError>>
  updateIssueTypeLabel(
    command: UpdateIssueTypeLabelCommand
  ): Promise<Result<IssueType, IssueError>>
  deleteIssueType(typeId: number): Promise<Result<void, IssueError>>
  listIssueResolutions(
    projectId: number
  ): Promise<Result<readonly IssueResolution[], IssueError>>
  listProjectSprints(
    projectId: number
  ): Promise<Result<readonly ProjectSprint[], IssueError>>
  createProjectSprint(
    command: CreateProjectSprintCommand
  ): Promise<Result<ProjectSprint, IssueError>>
  updateSprintStatus(
    command: UpdateSprintStatusCommand
  ): Promise<Result<ProjectSprint, IssueError>>
  archiveProjectSprint(sprintId: number): Promise<Result<void, IssueError>>
  listSprintIssues(
    projectId: number,
    sprintIri: string
  ): Promise<Result<readonly BoardIssue[], IssueError>>
  listBacklogIssues(
    projectId: number
  ): Promise<Result<readonly BoardIssue[], IssueError>>
}
