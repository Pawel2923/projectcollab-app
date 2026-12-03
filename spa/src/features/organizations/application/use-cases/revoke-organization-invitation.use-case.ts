import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { RevokeOrganizationInvitationError } from "../../domain/errors/organization-error"
import type {
  OrganizationGatewayPort,
  RevokeOrganizationInvitationCommand,
} from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"
import { organizationKeys } from "../organization-keys"

export class RevokeOrganizationInvitationUseCase {
  private readonly gateway: OrganizationGatewayPort
  private readonly queryClient: QueryClient

  constructor(
    gateway: OrganizationGatewayPort = defaultOrganizationGateway,
    queryClient: QueryClient = defaultQueryClient
  ) {
    this.gateway = gateway
    this.queryClient = queryClient
  }

  public async execute(
    command: RevokeOrganizationInvitationCommand
  ): Promise<Result<void, RevokeOrganizationInvitationError>> {
    const result = await this.gateway.revokeOrganizationInvitation(command)

    if (result.ok) {
      await this.queryClient.invalidateQueries({
        queryKey: organizationKeys.invitations(command.organizationId),
      })
    }

    return result
  }
}

export const revokeOrganizationInvitationUseCase =
  new RevokeOrganizationInvitationUseCase()
