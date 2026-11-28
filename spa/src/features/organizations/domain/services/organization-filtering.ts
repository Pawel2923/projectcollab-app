import type {
  InvitableUser,
  Organization,
  OrganizationMember,
} from "../models/organization"

export function filterOrganizationsByName(
  organizations: readonly Organization[],
  query: string
): readonly Organization[] {
  const normalized = query.trim().toLowerCase()
  if (!normalized) {
    return organizations
  }

  return organizations.filter((organization) =>
    organization.name.toLowerCase().includes(normalized)
  )
}

export function filterAvailableUsersForInvite(
  allUsers: readonly InvitableUser[],
  existingMembers: readonly OrganizationMember[],
  query: string
): readonly InvitableUser[] {
  const existingIds = new Set(existingMembers.map((entry) => entry.member.id))
  const available = allUsers.filter((user) => !existingIds.has(user.id))

  const normalized = query.trim().toLowerCase()
  if (!normalized) {
    return available
  }

  return available.filter(
    (user) =>
      Boolean(user.username?.toLowerCase().includes(normalized)) ||
      user.email.toLowerCase().includes(normalized)
  )
}

export function calculateTotalPages(
  totalItems: number,
  itemsPerPage: number
): number {
  if (itemsPerPage <= 0 || totalItems <= 0) {
    return 1
  }
  return Math.max(1, Math.ceil(totalItems / itemsPerPage))
}

export function normalizeOrganizationsPage(rawPage: unknown): number {
  if (typeof rawPage === "number") {
    return Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1
  }

  if (typeof rawPage === "string") {
    const trimmed = rawPage.trim()
    if (!/^\d+$/.test(trimmed)) {
      return 1
    }
    const parsed = Number.parseInt(trimmed, 10)
    return parsed >= 1 ? parsed : 1
  }

  return 1
}

export function getOrganizationOverviewUrl(organizationId: number): string {
  return `/organizations/${organizationId}/overview`
}

export function getOrganizationMembersUrl(organizationId: number): string {
  return `/organizations/${organizationId}/members`
}
