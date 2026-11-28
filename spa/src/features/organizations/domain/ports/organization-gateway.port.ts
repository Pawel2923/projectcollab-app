import type { Result } from "@/shared/result"
import type {
  ArchiveOrganizationError,
  CreateOrganizationError,
  InviteOrganizationMemberError,
  OrganizationError,
} from "../errors/organization-error"
import type {
  InvitableUser,
  Organization,
  OrganizationMember,
  PaginatedOrganizations,
} from "../models/organization"

export interface ListOrganizationsParams {
  readonly page: number
  readonly itemsPerPage: number
}

export interface CreateOrganizationCommand {
  readonly name: string
}

export interface ArchiveOrganizationCommand {
  readonly organizationId: number
}

export interface InviteOrganizationMemberCommand {
  readonly organizationId: number
  readonly userId: number
}

export interface OrganizationGatewayPort {
  listOrganizations(
    params: ListOrganizationsParams
  ): Promise<Result<PaginatedOrganizations, OrganizationError>>
  listOrganizationMembers(
    organizationId: number
  ): Promise<Result<readonly OrganizationMember[], OrganizationError>>
  listInvitableUsers(): Promise<
    Result<readonly InvitableUser[], OrganizationError>
  >
  createOrganization(
    command: CreateOrganizationCommand
  ): Promise<Result<Organization, CreateOrganizationError>>
  archiveOrganization(
    command: ArchiveOrganizationCommand
  ): Promise<Result<void, ArchiveOrganizationError>>
  inviteOrganizationMember(
    command: InviteOrganizationMemberCommand
  ): Promise<Result<OrganizationMember, InviteOrganizationMemberError>>
}
