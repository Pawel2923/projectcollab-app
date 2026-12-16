import { err, type Result } from "@/shared/result"
import {
  createInvitationNotFoundError,
  type PreviewOrganizationInvitationError,
} from "../../domain/errors/organization-error"
import type { OrganizationInvitationPreview } from "../../domain/models/organization-invitation"
import type { OrganizationGatewayPort } from "../../domain/ports/organization-gateway.port"
import { extractAndNormalizeInvitationCode } from "../../domain/services/invitation-code"
import { organizationGateway as defaultOrganizationGateway } from "../../infrastructure/adapters/http-organization-gateway"

export class PreviewOrganizationInvitationUseCase {
  private readonly gateway: OrganizationGatewayPort

  constructor(gateway: OrganizationGatewayPort = defaultOrganizationGateway) {
    this.gateway = gateway
  }

  public async execute(
    rawCode: string
  ): Promise<
    Result<OrganizationInvitationPreview, PreviewOrganizationInvitationError>
  > {
    const normalizedCode = extractAndNormalizeInvitationCode(rawCode)
    if (!normalizedCode) {
      return err(createInvitationNotFoundError())
    }

    return this.gateway.previewOrganizationInvitation(normalizedCode)
  }
}

export const previewOrganizationInvitationUseCase =
  new PreviewOrganizationInvitationUseCase()
