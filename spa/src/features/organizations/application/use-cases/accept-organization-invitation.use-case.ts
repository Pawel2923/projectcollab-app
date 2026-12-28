import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import { err, type Result } from "@/shared/result"
import {
  createInvitationNotFoundError,
  type AcceptOrganizationInvitationError,
} from "../../domain/errors/organization-error"
import type { AcceptedOrganizationInvitation } from "../../domain/models/organization-invitation"
import type {
  AcceptOrganizationInvitationCommand,
  OrganizationGatewayPort,
} from "../../domain/ports/organization-gateway.port"
import { extractAndNormalizeInvitationCode } from "../../domain/services/invitation-code"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"
import { organizationKeys } from "../organization-keys"

export class AcceptOrganizationInvitationUseCase {
  private readonly gateway: OrganizationGatewayPort
  private readonly queryClient: QueryClient

  constructor(
    gateway: OrganizationGatewayPort = defaultOrganizationGateway,
    queryClient: QueryClient = defaultQueryClient
  ) {
    this.gateway = gateway
    this.queryClient = queryClient
  }

  public async execute(
    command: AcceptOrganizationInvitationCommand
  ): Promise<
    Result<AcceptedOrganizationInvitation, AcceptOrganizationInvitationError>
  > {
    const normalizedCode = extractAndNormalizeInvitationCode(command.code)
    if (!normalizedCode) {
      return err(createInvitationNotFoundError())
    }

    const result = await this.gateway.acceptOrganizationInvitation({
      code: normalizedCode,
    })

    if (result.ok) {
      const orgId = result.value.organizationId
      await Promise.all([
        this.queryClient.invalidateQueries({
          queryKey: organizationKeys.lists(),
        }),
        this.queryClient.invalidateQueries({
          queryKey: organizationKeys.detail(orgId),
        }),
        this.queryClient.invalidateQueries({
          queryKey: organizationKeys.members(orgId),
        }),
        this.queryClient.invalidateQueries({
          queryKey: organizationKeys.invitationPreview(normalizedCode),
        }),
      ])
    }

    return result
  }
}

export const acceptOrganizationInvitationUseCase =
  new AcceptOrganizationInvitationUseCase()
