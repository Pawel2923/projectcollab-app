import type { AppLocale } from "@/shared/i18n"
import type { Result } from "@/shared/result"
import type {
  CreateProjectError,
  InviteProjectMemberError,
  ProjectError,
  RemoveProjectImageError,
  UploadProjectImageError,
} from "../errors/project-error"
import type {
  PaginatedProjects,
  Project,
  ProjectAssignableRole,
  ProjectImageMetadata,
  ProjectMember,
  ProjectOverviewSnapshot,
} from "../models/project"

export interface ListOrganizationProjectsParams {
  readonly organizationId: number
  readonly page: number
  readonly itemsPerPage: number
}

export interface CreateProjectCommand {
  readonly organizationId: number
  readonly name: string
  readonly locale?: AppLocale
}

export interface UpdateProjectNameCommand {
  readonly projectId: number
  readonly name: string
}

export interface UpdateProjectMemberRoleCommand {
  readonly memberId: number
  readonly role: ProjectAssignableRole
}

export interface InviteProjectMemberCommand {
  readonly projectId: number
  readonly userId: number
  readonly role: ProjectAssignableRole
}

export interface UploadProjectImageCommand {
  readonly projectId: number
  readonly organizationId: number
  readonly file: Blob
  readonly fileName?: string
}

export interface RemoveProjectImageCommand {
  readonly projectId: number
  readonly organizationId: number
}

export interface ProjectGatewayPort {
  getProject(projectId: number): Promise<Result<Project, ProjectError>>
  listOrganizationProjects(
    params: ListOrganizationProjectsParams
  ): Promise<Result<PaginatedProjects, ProjectError>>
  listProjectMembers(
    projectId: number
  ): Promise<Result<readonly ProjectMember[], ProjectError>>
  createProject(
    command: CreateProjectCommand
  ): Promise<Result<Project, CreateProjectError>>
  updateProjectName(
    command: UpdateProjectNameCommand
  ): Promise<Result<Project, ProjectError>>
  archiveProject(projectId: number): Promise<Result<void, ProjectError>>
  updateProjectMemberRole(
    command: UpdateProjectMemberRoleCommand
  ): Promise<Result<ProjectMember, ProjectError>>
  inviteProjectMember(
    command: InviteProjectMemberCommand
  ): Promise<Result<ProjectMember, InviteProjectMemberError>>
  removeProjectMember(memberId: number): Promise<Result<void, ProjectError>>
  uploadProjectImage(
    command: UploadProjectImageCommand
  ): Promise<Result<ProjectImageMetadata, UploadProjectImageError>>
  removeProjectImage(
    command: RemoveProjectImageCommand
  ): Promise<Result<void, RemoveProjectImageError>>
  getProjectOverviewSnapshot(
    projectId: number
  ): Promise<Result<ProjectOverviewSnapshot, ProjectError>>
}
