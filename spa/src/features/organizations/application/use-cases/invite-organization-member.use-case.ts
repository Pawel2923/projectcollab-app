import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { InviteOrganizationMemberError } from "../../domain/errors/organization-error"
import type { OrganizationMember } from "../../domain/models/organization"
import type {
  InviteOrganizationMemberCommand,
  OrganizationGatewayPort,
} from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"
import { organizationKeys } from "../organization-keys"

export class InviteOrganizationMemberUseCase {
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
    command: InviteOrganizationMemberCommand
  ): Promise<Result<OrganizationMember, InviteOrganizationMemberError>> {
    const result = await this.gateway.inviteOrganizationMember(command)

    if (result.ok) {
      await this.queryClientInstance.invalidateQueries({
        queryKey: organizationKeys.members(command.organizationId),
      })
    }

    return result
  }
}

export const inviteOrganizationMemberUseCase =
  new InviteOrganizationMemberUseCase()
