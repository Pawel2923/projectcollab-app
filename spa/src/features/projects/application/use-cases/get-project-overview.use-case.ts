import type { Result } from "@/shared/result"
import type { ProjectError } from "../../domain/errors/project-error"
import type { ProjectOverviewSnapshot } from "../../domain/models/project"
import type { ProjectGatewayPort } from "../../domain/ports/project-gateway.port"
import { projectGateway as defaultProjectGateway } from "../../infrastructure/adapters/http-project-gateway"

export class GetProjectOverviewUseCase {
  private readonly gateway: ProjectGatewayPort

  constructor(gateway: ProjectGatewayPort = defaultProjectGateway) {
    this.gateway = gateway
  }

  public async execute(
    projectId: number
  ): Promise<Result<ProjectOverviewSnapshot, ProjectError>> {
    return this.gateway.getProjectOverviewSnapshot(projectId)
  }
}

export const getProjectOverviewUseCase = new GetProjectOverviewUseCase()
