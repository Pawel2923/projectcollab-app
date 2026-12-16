import type { Result } from "@/shared/result"
import type { OrganizationError } from "../../domain/errors/organization-error"
import type { OrganizationChatsOverview } from "../../domain/models/organization"
import type { OrganizationGatewayPort } from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"

export class ListOrganizationRecentChatsUseCase {
  private readonly gateway: OrganizationGatewayPort

  constructor(gateway: OrganizationGatewayPort = defaultOrganizationGateway) {
    this.gateway = gateway
  }

  public async execute(
    organizationId: number,
    limit: number = 5
  ): Promise<Result<OrganizationChatsOverview, OrganizationError>> {
    return this.gateway.listOrganizationRecentChats(organizationId, limit)
  }
}

export const listOrganizationRecentChatsUseCase =
  new ListOrganizationRecentChatsUseCase()
