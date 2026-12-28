import type { UtcIsoString } from "@/shared/datetime"

export const DEFAULT_ORGANIZATIONS_PAGE_SIZE = 12

export type OrganizationRoleValue = "CREATOR" | "ADMIN" | "MEMBER"

export interface Organization {
  readonly id: number
  readonly name: string
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface OrganizationImageMetadata {
  readonly id: number
  readonly imageVersion: string
  readonly imageUrl: string
}

export interface OrganizationMemberUser {
  readonly id: number
  readonly email: string
  readonly username?: string
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface OrganizationMember {
  readonly id: number
  readonly organizationId: number
  readonly member: OrganizationMemberUser
  readonly role: OrganizationRoleValue | null
  readonly isBlocked: boolean
  readonly invitedBy?: OrganizationMemberUser
  readonly joinedAt: UtcIsoString
}

export interface PaginatedOrganizations {
  readonly items: readonly Organization[]
  readonly totalItems: number
  readonly page: number
  readonly itemsPerPage: number
}

export type OrganizationChatType = "general" | "direct" | "group"

export interface OrganizationProjectSummary {
  readonly id: number
  readonly name: string
  readonly memberCount: number
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface OrganizationProjectsOverview {
  readonly items: readonly OrganizationProjectSummary[]
  readonly totalItems: number
}

export interface OrganizationChatSummary {
  readonly id: number
  readonly name: string
  readonly type: OrganizationChatType
  readonly lastMessageAt?: UtcIsoString
  readonly participants?: readonly OrganizationMemberUser[]
}

export interface OrganizationChatsOverview {
  readonly items: readonly OrganizationChatSummary[]
  readonly totalItems: number
}
