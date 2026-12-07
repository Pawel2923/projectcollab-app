import type { UtcIsoString } from "@/shared/datetime"
import type { Result } from "@/shared/result"
import type { IssueError } from "../errors/issue-error"
import type {
  BoardIssue,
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

export interface IssueGatewayPort {
  listProjectIssues(
    query: ListProjectIssuesQuery
  ): Promise<Result<readonly BoardIssue[], IssueError>>
  createIssue(
    command: CreateIssueCommand
  ): Promise<Result<BoardIssue, IssueError>>
  updateIssueStatus(
    command: UpdateIssueStatusCommand
  ): Promise<Result<BoardIssue, IssueError>>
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
}
