import type { Result } from "@/shared/result"
import type { OrganizationError } from "../../domain/errors/organization-error"
import type { OrganizationMember } from "../../domain/models/organization"
import type { OrganizationGatewayPort } from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"

export class ListOrganizationMembersUseCase {
  private readonly gateway: OrganizationGatewayPort

  constructor(gateway: OrganizationGatewayPort = defaultOrganizationGateway) {
    this.gateway = gateway
  }

  public async execute(
    organizationId: number
  ): Promise<Result<readonly OrganizationMember[], OrganizationError>> {
    return this.gateway.listOrganizationMembers(organizationId)
  }
}

export const listOrganizationMembersUseCase =
  new ListOrganizationMembersUseCase()
