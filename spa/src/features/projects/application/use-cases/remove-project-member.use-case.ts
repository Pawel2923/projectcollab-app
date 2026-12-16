import type { QueryClient } from "@tanstack/react-query"
import { organizationKeys } from "@/features/organizations"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { ProjectError } from "../../domain/errors/project-error"
import type { ProjectGatewayPort } from "../../domain/ports/project-gateway.port"
import { projectGateway as defaultProjectGateway } from "../../infrastructure/adapters/http-project-gateway"
import { projectKeys } from "../project-keys"

export interface RemoveProjectMemberInput {
  readonly memberId: number
  readonly projectId: number
  readonly organizationId: number
}

export class RemoveProjectMemberUseCase {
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
    input: RemoveProjectMemberInput
  ): Promise<Result<void, ProjectError>> {
    const result = await this.gateway.removeProjectMember(input.memberId)
    if (result.ok) {
      await Promise.all([
        this.queryClientInstance.invalidateQueries({
          queryKey: projectKeys.members(input.projectId),
        }),
        this.queryClientInstance.invalidateQueries({
          queryKey: projectKeys.detail(input.projectId),
        }),
        this.queryClientInstance.invalidateQueries({
          queryKey: projectKeys.lists(),
        }),
        this.queryClientInstance.invalidateQueries({
          queryKey: organizationKeys.recentProjects(input.organizationId),
        }),
      ])
    }
    return result
  }
}

export const removeProjectMemberUseCase = new RemoveProjectMemberUseCase()
