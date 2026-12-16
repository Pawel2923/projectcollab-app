import type { Result } from "@/shared/result"
import type { OrganizationError } from "../../domain/errors/organization-error"
import {
  DEFAULT_ORGANIZATIONS_PAGE_SIZE,
  type PaginatedOrganizations,
} from "../../domain/models/organization"
import type {
  ListOrganizationsParams,
  OrganizationGatewayPort,
} from "../../domain/ports/organization-gateway.port"
import { normalizeOrganizationsPage } from "../../domain/services/organization-filtering"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"

export class ListOrganizationsUseCase {
  private readonly gateway: OrganizationGatewayPort

  constructor(gateway: OrganizationGatewayPort = defaultOrganizationGateway) {
    this.gateway = gateway
  }

  public async execute(
    params: Partial<ListOrganizationsParams> = {}
  ): Promise<Result<PaginatedOrganizations, OrganizationError>> {
    const page = normalizeOrganizationsPage(params.page)
    const itemsPerPage =
      params.itemsPerPage && params.itemsPerPage > 0
        ? params.itemsPerPage
        : DEFAULT_ORGANIZATIONS_PAGE_SIZE

    return this.gateway.listOrganizations({ page, itemsPerPage })
  }
}

export const listOrganizationsUseCase = new ListOrganizationsUseCase()
