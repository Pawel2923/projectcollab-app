import type { Result } from "@/shared/result"
import type { CreateProjectError, ProjectError } from "../errors/project-error"
import type {
  PaginatedProjects,
  Project,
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
  getProjectOverviewSnapshot(
    projectId: number
  ): Promise<Result<ProjectOverviewSnapshot, ProjectError>>
}
