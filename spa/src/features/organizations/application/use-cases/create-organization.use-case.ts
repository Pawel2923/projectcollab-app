import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { CreateOrganizationError } from "../../domain/errors/organization-error"
import type { Organization } from "../../domain/models/organization"
import type {
  CreateOrganizationCommand,
  OrganizationGatewayPort,
} from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"
import { organizationKeys } from "../organization-keys"

export class CreateOrganizationUseCase {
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
    command: CreateOrganizationCommand
  ): Promise<Result<Organization, CreateOrganizationError>> {
    const result = await this.gateway.createOrganization({
      name: command.name.trim(),
    })

    if (result.ok) {
      await this.queryClientInstance.invalidateQueries({
        queryKey: organizationKeys.lists(),
      })
    }

    return result
  }
}

export const createOrganizationUseCase = new CreateOrganizationUseCase()
