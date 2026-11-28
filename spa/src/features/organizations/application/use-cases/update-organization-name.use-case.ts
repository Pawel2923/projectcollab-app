import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { UpdateOrganizationError } from "../../domain/errors/organization-error"
import type { Organization } from "../../domain/models/organization"
import type {
  OrganizationGatewayPort,
  UpdateOrganizationCommand,
} from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"
import { organizationKeys } from "../organization-keys"

export class UpdateOrganizationNameUseCase {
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
    command: UpdateOrganizationCommand
  ): Promise<Result<Organization, UpdateOrganizationError>> {
    const result = await this.gateway.updateOrganization({
      organizationId: command.organizationId,
      name: command.name.trim(),
    })

    if (result.ok) {
      this.queryClientInstance.setQueryData(
        organizationKeys.detail(command.organizationId),
        result.value
      )
      await Promise.all([
        this.queryClientInstance.invalidateQueries({
          queryKey: organizationKeys.detail(command.organizationId),
        }),
        this.queryClientInstance.invalidateQueries({
          queryKey: organizationKeys.lists(),
        }),
      ])
    }

    return result
  }
}

export const updateOrganizationNameUseCase = new UpdateOrganizationNameUseCase()
