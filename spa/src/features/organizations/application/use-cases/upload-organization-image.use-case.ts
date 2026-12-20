import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { UploadOrganizationImageError } from "../../domain/errors/organization-error"
import type { OrganizationImageMetadata } from "../../domain/models/organization"
import type {
  OrganizationGatewayPort,
  UploadOrganizationImageCommand,
} from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"
import { organizationKeys } from "../organization-keys"

export class UploadOrganizationImageUseCase {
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
    command: UploadOrganizationImageCommand
  ): Promise<Result<OrganizationImageMetadata, UploadOrganizationImageError>> {
    const result = await this.gateway.uploadOrganizationImage(command)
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

export const uploadOrganizationImageUseCase =
  new UploadOrganizationImageUseCase(
    defaultOrganizationGateway,
    defaultQueryClient
  )
