import type { Result } from "@/shared/result"
import type {
  ArchiveOrganizationError,
  CreateOrganizationError,
  InviteOrganizationMemberError,
  OrganizationError,
  RemoveOrganizationMemberError,
  UpdateOrganizationError,
  UpdateOrganizationMemberRoleError,
} from "../errors/organization-error"
import type {
  InvitableUser,
  Organization,
  OrganizationChatsOverview,
  OrganizationMember,
  OrganizationProjectsOverview,
  OrganizationRoleValue,
  PaginatedOrganizations,
} from "../models/organization"

export interface ListOrganizationsParams {
  readonly page: number
  readonly itemsPerPage: number
}

export interface CreateOrganizationCommand {
  readonly name: string
}

export interface UpdateOrganizationCommand {
  readonly organizationId: number
  readonly name: string
}

export interface ArchiveOrganizationCommand {
  readonly organizationId: number
}

export interface InviteOrganizationMemberCommand {
  readonly organizationId: number
  readonly userId: number
}

export interface UpdateOrganizationMemberRoleCommand {
  readonly organizationId: number
  readonly memberId: number
  readonly role: OrganizationRoleValue
}

export interface RemoveOrganizationMemberCommand {
  readonly organizationId: number
  readonly memberId: number
}

export interface OrganizationGatewayPort {
  getOrganization(
    organizationId: number
  ): Promise<Result<Organization, OrganizationError>>
  listOrganizations(
    params: ListOrganizationsParams
  ): Promise<Result<PaginatedOrganizations, OrganizationError>>
  listOrganizationMembers(
    organizationId: number
  ): Promise<Result<readonly OrganizationMember[], OrganizationError>>
  listOrganizationRecentProjects(
    organizationId: number,
    limit?: number
  ): Promise<Result<OrganizationProjectsOverview, OrganizationError>>
  listOrganizationRecentChats(
    organizationId: number,
    limit?: number
  ): Promise<Result<OrganizationChatsOverview, OrganizationError>>
  listInvitableUsers(): Promise<
    Result<readonly InvitableUser[], OrganizationError>
  >
  createOrganization(
    command: CreateOrganizationCommand
  ): Promise<Result<Organization, CreateOrganizationError>>
  updateOrganization(
    command: UpdateOrganizationCommand
  ): Promise<Result<Organization, UpdateOrganizationError>>
  archiveOrganization(
    command: ArchiveOrganizationCommand
  ): Promise<Result<void, ArchiveOrganizationError>>
  inviteOrganizationMember(
    command: InviteOrganizationMemberCommand
  ): Promise<Result<OrganizationMember, InviteOrganizationMemberError>>
  updateOrganizationMemberRole(
    command: UpdateOrganizationMemberRoleCommand
  ): Promise<Result<OrganizationMember, UpdateOrganizationMemberRoleError>>
  removeOrganizationMember(
    command: RemoveOrganizationMemberCommand
  ): Promise<Result<void, RemoveOrganizationMemberError>>
}
