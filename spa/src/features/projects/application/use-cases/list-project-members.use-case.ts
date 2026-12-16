import type { Result } from "@/shared/result"
import type { ProjectError } from "../../domain/errors/project-error"
import type { ProjectMember } from "../../domain/models/project"
import type { ProjectGatewayPort } from "../../domain/ports/project-gateway.port"
import { projectGateway as defaultProjectGateway } from "../../infrastructure/adapters/http-project-gateway"

export class ListProjectMembersUseCase {
  private readonly gateway: ProjectGatewayPort

  constructor(gateway: ProjectGatewayPort = defaultProjectGateway) {
    this.gateway = gateway
  }

  public async execute(
    projectId: number
  ): Promise<Result<readonly ProjectMember[], ProjectError>> {
    return this.gateway.listProjectMembers(projectId)
  }
}

export const listProjectMembersUseCase = new ListProjectMembersUseCase()
