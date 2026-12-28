import type { QueryClient } from "@tanstack/react-query"
import { organizationKeys } from "@/features/organizations"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { RemoveProjectImageError } from "../../domain/errors/project-error"
import type {
  ProjectGatewayPort,
  RemoveProjectImageCommand,
} from "../../domain/ports/project-gateway.port"
import { projectGateway as defaultProjectGateway } from "../../infrastructure/adapters/http-project-gateway"
import { projectKeys } from "../project-keys"

export class RemoveProjectImageUseCase {
  private readonly gateway: ProjectGatewayPort
  private readonly queryClient: QueryClient

  public constructor(gateway: ProjectGatewayPort, queryClient: QueryClient) {
    this.gateway = gateway
    this.queryClient = queryClient
  }

  public async execute(
    command: RemoveProjectImageCommand
  ): Promise<Result<void, RemoveProjectImageError>> {
    const result = await this.gateway.removeProjectImage(command)
    if (result.ok) {
      await Promise.all([
        this.queryClient.invalidateQueries({
          queryKey: projectKeys.detail(command.projectId),
        }),
        this.queryClient.invalidateQueries({
          queryKey: projectKeys.lists(),
        }),
        this.queryClient.invalidateQueries({
          queryKey: organizationKeys.recentProjects(command.organizationId),
        }),
      ])
    }
    return result
  }
}

export const removeProjectImageUseCase = new RemoveProjectImageUseCase(
  defaultProjectGateway,
  defaultQueryClient
)
