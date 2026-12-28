import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { RemoveOrganizationImageError } from "../../domain/errors/organization-error"
import type {
  OrganizationGatewayPort,
  RemoveOrganizationImageCommand,
} from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"
import { organizationKeys } from "../organization-keys"

export class RemoveOrganizationImageUseCase {
  private readonly gateway: OrganizationGatewayPort
  private readonly queryClient: QueryClient

  public constructor(
    gateway: OrganizationGatewayPort,
    queryClient: QueryClient
  ) {
    this.gateway = gateway
    this.queryClient = queryClient
  }

  public async execute(
    command: RemoveOrganizationImageCommand
  ): Promise<Result<void, RemoveOrganizationImageError>> {
    const result = await this.gateway.removeOrganizationImage(command)
    if (result.ok) {
      await Promise.all([
        this.queryClient.invalidateQueries({
          queryKey: organizationKeys.detail(command.organizationId),
        }),
        this.queryClient.invalidateQueries({
          queryKey: organizationKeys.lists(),
        }),
      ])
    }
    return result
  }
}

export const removeOrganizationImageUseCase =
  new RemoveOrganizationImageUseCase(
    defaultOrganizationGateway,
    defaultQueryClient
  )
