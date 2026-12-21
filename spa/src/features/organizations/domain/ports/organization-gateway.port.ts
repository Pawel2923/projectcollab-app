import type { Result } from "@/shared/result"
import type {
  AcceptOrganizationInvitationError,
  ArchiveOrganizationError,
  CreateOrganizationError,
  CreateOrganizationInvitationError,
  OrganizationError,
  PreviewOrganizationInvitationError,
  RemoveOrganizationImageError,
  RemoveOrganizationMemberError,
  RevokeOrganizationInvitationError,
  UpdateOrganizationError,
  UpdateOrganizationMemberRoleError,
  UploadOrganizationImageError,
} from "../errors/organization-error"
import type {
  Organization,
  OrganizationChatsOverview,
  OrganizationImageMetadata,
  OrganizationMember,
  OrganizationProjectsOverview,
  OrganizationRoleValue,
  PaginatedOrganizations,
} from "../models/organization"
import type {
  AcceptedOrganizationInvitation,
  OrganizationInvitation,
  OrganizationInvitationPreview,
} from "../models/organization-invitation"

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

export interface CreateOrganizationInvitationCommand {
  readonly organizationId: number
  readonly expiresInHours: number | null
  readonly maxUses: number | null
}

export interface RevokeOrganizationInvitationCommand {
  readonly organizationId: number
  readonly invitationId: number
}

export interface AcceptOrganizationInvitationCommand {
  readonly code: string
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

export interface UploadOrganizationImageCommand {
  readonly organizationId: number
  readonly file: File | Blob
  readonly fileName?: string
}

export interface RemoveOrganizationImageCommand {
  readonly organizationId: number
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
  listOrganizationInvitations(
    organizationId: number
  ): Promise<Result<readonly OrganizationInvitation[], OrganizationError>>
  createOrganization(
    command: CreateOrganizationCommand
  ): Promise<Result<Organization, CreateOrganizationError>>
  updateOrganization(
    command: UpdateOrganizationCommand
  ): Promise<Result<Organization, UpdateOrganizationError>>
  archiveOrganization(
    command: ArchiveOrganizationCommand
  ): Promise<Result<void, ArchiveOrganizationError>>
  createOrganizationInvitation(
    command: CreateOrganizationInvitationCommand
  ): Promise<Result<OrganizationInvitation, CreateOrganizationInvitationError>>
  revokeOrganizationInvitation(
    command: RevokeOrganizationInvitationCommand
  ): Promise<Result<void, RevokeOrganizationInvitationError>>
  previewOrganizationInvitation(
    code: string
  ): Promise<
    Result<OrganizationInvitationPreview, PreviewOrganizationInvitationError>
  >
  acceptOrganizationInvitation(
    command: AcceptOrganizationInvitationCommand
  ): Promise<
    Result<AcceptedOrganizationInvitation, AcceptOrganizationInvitationError>
  >
  updateOrganizationMemberRole(
    command: UpdateOrganizationMemberRoleCommand
  ): Promise<Result<OrganizationMember, UpdateOrganizationMemberRoleError>>
  removeOrganizationMember(
    command: RemoveOrganizationMemberCommand
  ): Promise<Result<void, RemoveOrganizationMemberError>>
  uploadOrganizationImage(
    command: UploadOrganizationImageCommand
  ): Promise<Result<OrganizationImageMetadata, UploadOrganizationImageError>>
  removeOrganizationImage(
    command: RemoveOrganizationImageCommand
  ): Promise<Result<void, RemoveOrganizationImageError>>
}
