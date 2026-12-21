import type { UtcIsoString } from "@/shared/datetime"

export type OrganizationInvitationStatus =
  "valid" | "expired" | "revoked" | "max_uses_reached"

export type InvitationExpiryPreset = "never" | "1" | "24" | "168" | "720"

export type InvitationMaxUsesPreset =
  "unlimited" | "1" | "5" | "10" | "25" | "100"

export interface OrganizationInvitation {
  readonly id: number
  readonly organizationId: number
  readonly code: string
  readonly createdAt: UtcIsoString
  readonly expiresAt: UtcIsoString | null
  readonly maxUses: number | null
  readonly usesCount: number
  readonly isRevoked: boolean
}

export interface OrganizationInvitationPreview {
  readonly code: string
  readonly organizationId: number
  readonly organizationName: string
  readonly status: OrganizationInvitationStatus
  readonly alreadyMember: boolean
  readonly isBlocked: boolean
  readonly expiresAt: UtcIsoString | null
  readonly organizationImageVersion?: string | null
  readonly organizationImageUrl?: string | null
}

export interface AcceptedOrganizationInvitation {
  readonly organizationId: number
  readonly organizationName: string
  readonly membershipId: number
}
