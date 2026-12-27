export interface ApiHydraCollectionDto<T> {
  readonly "@context"?: string
  readonly "@id"?: string
  readonly "@type"?: string
  readonly member?: readonly T[]
  readonly totalItems?: number
  readonly "hydra:member"?: readonly T[]
  readonly "hydra:totalItems"?: number
}

export interface ApiOrganizationDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly name: string
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ApiOrganizationImageResponseDto {
  readonly id: number
  readonly imageVersion: string
  readonly imageUrl: string
}

export interface ApiOrganizationRoleDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id?: number
  readonly value: string
}

export interface ApiOrganizationUserSummaryDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly email: string
  readonly username?: string | null
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ApiOrganizationMemberDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly member: ApiOrganizationUserSummaryDto
  readonly organization:
    string | { readonly id?: number; readonly "@id"?: string }
  readonly role?: ApiOrganizationRoleDto | null
  readonly isBlocked: boolean
  readonly invitedBy?: ApiOrganizationUserSummaryDto | null
  readonly joinedAt: string
}

export interface ApiOrganizationInvitationDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly organizationId: number
  readonly code: string
  readonly createdAt: string
  readonly expiresAt?: string | null
  readonly maxUses?: number | null
  readonly usesCount: number
  readonly isRevoked: boolean
}

export interface ApiOrganizationInvitationPreviewDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly code: string
  readonly organizationId: number
  readonly organizationName: string
  readonly status: string
  readonly alreadyMember: boolean
  readonly isBlocked: boolean
  readonly expiresAt?: string | null
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ApiAcceptedOrganizationInvitationDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly organizationId: number
  readonly organizationName: string
  readonly membershipId: number
}

export interface ApiOrganizationProjectDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly name: string
  readonly projectMembers?: readonly unknown[]
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ApiOrganizationChatMemberDto {
  readonly member?: ApiOrganizationUserSummaryDto | null
}

export interface ApiOrganizationChatDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly name: string
  readonly type?: string
  readonly lastMessageAt?: string | null
  readonly chatMembers?: readonly (ApiOrganizationChatMemberDto | string)[]
}
