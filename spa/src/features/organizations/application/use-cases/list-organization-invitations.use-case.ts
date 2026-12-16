import type { Result } from "@/shared/result"
import type { OrganizationError } from "../../domain/errors/organization-error"
import type { OrganizationInvitation } from "../../domain/models/organization-invitation"
import type { OrganizationGatewayPort } from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"

export class ListOrganizationInvitationsUseCase {
  private readonly gateway: OrganizationGatewayPort

  constructor(gateway: OrganizationGatewayPort = defaultOrganizationGateway) {
    this.gateway = gateway
  }

  public async execute(
    organizationId: number
  ): Promise<Result<readonly OrganizationInvitation[], OrganizationError>> {
    return this.gateway.listOrganizationInvitations(organizationId)
  }
}

export const listOrganizationInvitationsUseCase =
  new ListOrganizationInvitationsUseCase()
