import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { ProjectError } from "../../domain/errors/project-error"
import type { ProjectMember } from "../../domain/models/project"
import type {
  ProjectGatewayPort,
  UpdateProjectMemberRoleCommand,
} from "../../domain/ports/project-gateway.port"
import { projectGateway as defaultProjectGateway } from "../../infrastructure/adapters/http-project-gateway"
import { projectKeys } from "../project-keys"

export interface UpdateProjectMemberRoleInput extends UpdateProjectMemberRoleCommand {
  readonly projectId: number
}

export class UpdateProjectMemberRoleUseCase {
  private readonly gateway: ProjectGatewayPort
  private readonly queryClientInstance: QueryClient

  constructor(
    gateway: ProjectGatewayPort = defaultProjectGateway,
    queryClientInstance: QueryClient = defaultQueryClient
  ) {
    this.gateway = gateway
    this.queryClientInstance = queryClientInstance
  }

  public async execute(
    input: UpdateProjectMemberRoleInput
  ): Promise<Result<ProjectMember, ProjectError>> {
    const result = await this.gateway.updateProjectMemberRole({
      memberId: input.memberId,
      role: input.role,
    })
    if (result.ok) {
      await this.queryClientInstance.invalidateQueries({
        queryKey: projectKeys.members(input.projectId),
      })
    }
    return result
  }
}

export const updateProjectMemberRoleUseCase =
  new UpdateProjectMemberRoleUseCase()
