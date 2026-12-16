import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { RemoveOrganizationMemberError } from "../../domain/errors/organization-error"
import type {
  OrganizationGatewayPort,
  RemoveOrganizationMemberCommand,
} from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"
import { organizationKeys } from "../organization-keys"

export class RemoveOrganizationMemberUseCase {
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
    command: RemoveOrganizationMemberCommand
  ): Promise<Result<void, RemoveOrganizationMemberError>> {
    const result = await this.gateway.removeOrganizationMember(command)

    if (result.ok) {
      await this.queryClientInstance.invalidateQueries({
        queryKey: organizationKeys.members(command.organizationId),
      })
    }

    return result
  }
}

export const removeOrganizationMemberUseCase =
  new RemoveOrganizationMemberUseCase()
