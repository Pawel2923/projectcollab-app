import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { CreateOrganizationInvitationError } from "../../domain/errors/organization-error"
import type { OrganizationInvitation } from "../../domain/models/organization-invitation"
import type {
  CreateOrganizationInvitationCommand,
  OrganizationGatewayPort,
} from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"
import { organizationKeys } from "../organization-keys"

export class CreateOrganizationInvitationUseCase {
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
    command: CreateOrganizationInvitationCommand
  ): Promise<
    Result<OrganizationInvitation, CreateOrganizationInvitationError>
  > {
    const result = await this.gateway.createOrganizationInvitation(command)

    if (result.ok) {
      await this.queryClient.invalidateQueries({
        queryKey: organizationKeys.invitations(command.organizationId),
      })
    }

    return result
  }
}

export const createOrganizationInvitationUseCase =
  new CreateOrganizationInvitationUseCase()
