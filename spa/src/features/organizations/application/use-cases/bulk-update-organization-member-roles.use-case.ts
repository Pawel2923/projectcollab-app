import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { OrganizationRoleValue } from "../../domain/models/organization"
import type { OrganizationGatewayPort } from "../../domain/ports/organization-gateway.port"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"
import { organizationKeys } from "../organization-keys"

export interface BulkUpdateOrganizationMemberRolesCommand {
  readonly organizationId: number
  readonly memberIds: readonly number[]
  readonly role: OrganizationRoleValue
}

export interface BulkUpdateOrganizationMemberRolesResult {
  readonly succeededCount: number
  readonly failedCount: number
}

export class BulkUpdateOrganizationMemberRolesUseCase {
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
    command: BulkUpdateOrganizationMemberRolesCommand
  ): Promise<BulkUpdateOrganizationMemberRolesResult> {
    if (command.memberIds.length === 0) {
      return { succeededCount: 0, failedCount: 0 }
    }

    const settled = await Promise.all(
      command.memberIds.map((memberId) =>
        this.gateway.updateOrganizationMemberRole({
          organizationId: command.organizationId,
          memberId,
          role: command.role,
        })
      )
    )

    let succeededCount = 0
    let failedCount = 0

    for (const outcome of settled) {
      if (outcome.ok) {
        succeededCount += 1
      } else {
        failedCount += 1
      }
    }

    if (succeededCount > 0) {
      await this.queryClientInstance.invalidateQueries({
        queryKey: organizationKeys.members(command.organizationId),
      })
    }

    return { succeededCount, failedCount }
  }
}

export const bulkUpdateOrganizationMemberRolesUseCase =
  new BulkUpdateOrganizationMemberRolesUseCase()
