import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { ArchiveOrganizationError } from "../../domain/errors/organization-error"
import type {
  ArchiveOrganizationCommand,
  OrganizationGatewayPort,
} from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"
import { organizationKeys } from "../organization-keys"

export class ArchiveOrganizationUseCase {
  private readonly gateway: OrganizationGatewayPort
  private readonly queryClientInstance: QueryClient

  constructor(
    gateway: OrganizationGatewayPort = defaultOrganizationGateway,
    queryClientInstance: QueryClient = defaultQueryClient
  ) {
    this.gateway = gateway
    this.queryClientInstance = queryClientInstance
  }

  public async execute(
    command: ArchiveOrganizationCommand
  ): Promise<Result<void, ArchiveOrganizationError>> {
    const result = await this.gateway.archiveOrganization(command)

    if (result.ok) {
      await this.queryClientInstance.invalidateQueries({
        queryKey: organizationKeys.lists(),
      })
      this.queryClientInstance.removeQueries({
        queryKey: organizationKeys.detail(command.organizationId),
      })
      this.queryClientInstance.removeQueries({
        queryKey: organizationKeys.members(command.organizationId),
      })
      this.queryClientInstance.removeQueries({
        queryKey: organizationKeys.recentProjects(command.organizationId),
      })
      this.queryClientInstance.removeQueries({
        queryKey: organizationKeys.recentChats(command.organizationId),
      })
    }

    return result
  }
}

export const archiveOrganizationUseCase = new ArchiveOrganizationUseCase()
