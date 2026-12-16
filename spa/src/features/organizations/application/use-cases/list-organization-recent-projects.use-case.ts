import type { Result } from "@/shared/result"
import type { OrganizationError } from "../../domain/errors/organization-error"
import type { OrganizationProjectsOverview } from "../../domain/models/organization"
import type { OrganizationGatewayPort } from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"

export class ListOrganizationRecentProjectsUseCase {
  private readonly gateway: OrganizationGatewayPort

  constructor(gateway: OrganizationGatewayPort = defaultOrganizationGateway) {
    this.gateway = gateway
  }

  public async execute(
    organizationId: number,
    limit: number = 6
  ): Promise<Result<OrganizationProjectsOverview, OrganizationError>> {
    return this.gateway.listOrganizationRecentProjects(organizationId, limit)
  }
}

export const listOrganizationRecentProjectsUseCase =
  new ListOrganizationRecentProjectsUseCase()
