export const DEFAULT_ORGANIZATIONS_PAGE_SIZE = 12

export type OrganizationRoleValue = "CREATOR" | "ADMIN" | "MEMBER"

export interface Organization {
  readonly id: number
  readonly name: string
}

export interface OrganizationMemberUser {
  readonly id: number
  readonly email: string
  readonly username?: string
}

export interface OrganizationMember {
  readonly id: number
  readonly organizationId: number
  readonly member: OrganizationMemberUser
  readonly role: OrganizationRoleValue | null
  readonly isBlocked: boolean
  readonly invitedBy?: OrganizationMemberUser
  readonly joinedAt: string
}

export interface InvitableUser {
  readonly id: number
  readonly email: string
  readonly username?: string
}

export interface PaginatedOrganizations {
  readonly items: readonly Organization[]
  readonly totalItems: number
  readonly page: number
  readonly itemsPerPage: number
}
