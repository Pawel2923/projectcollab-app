import type { Result } from "@/shared/result"
import type { OrganizationError } from "../../domain/errors/organization-error"
import type { InvitableUser } from "../../domain/models/organization"
import type { OrganizationGatewayPort } from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"

export class ListInvitableUsersUseCase {
  private readonly gateway: OrganizationGatewayPort

  constructor(gateway: OrganizationGatewayPort = defaultOrganizationGateway) {
    this.gateway = gateway
  }

  public async execute(): Promise<
    Result<readonly InvitableUser[], OrganizationError>
  > {
    return this.gateway.listInvitableUsers()
  }
}

export const listInvitableUsersUseCase = new ListInvitableUsersUseCase()
