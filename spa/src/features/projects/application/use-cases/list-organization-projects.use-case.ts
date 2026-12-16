import type { Result } from "@/shared/result"
import type { ProjectError } from "../../domain/errors/project-error"
import type { PaginatedProjects } from "../../domain/models/project"
import type {
  ListOrganizationProjectsParams,
  ProjectGatewayPort,
} from "../../domain/ports/project-gateway.port"
import { projectGateway as defaultProjectGateway } from "../../infrastructure/adapters/http-project-gateway"

export class ListOrganizationProjectsUseCase {
  private readonly gateway: ProjectGatewayPort

  constructor(gateway: ProjectGatewayPort = defaultProjectGateway) {
    this.gateway = gateway
  }

  public async execute(
    params: ListOrganizationProjectsParams
  ): Promise<Result<PaginatedProjects, ProjectError>> {
    return this.gateway.listOrganizationProjects(params)
  }
}

export const listOrganizationProjectsUseCase =
  new ListOrganizationProjectsUseCase()
