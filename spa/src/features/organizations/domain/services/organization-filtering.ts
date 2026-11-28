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

export function parseOrganizationId(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isInteger(raw) && raw >= 1 ? raw : null
  }

  if (typeof raw === "string") {
    const trimmed = raw.trim()
    if (!/^[1-9]\d*$/.test(trimmed)) {
      return null
    }
    const parsed = Number.parseInt(trimmed, 10)
    return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null
  }

  return null
}

export function generateOrganizationAcronym(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) {
    return ""
  }

  return trimmed
    .split(/\s+/)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, ""))
    .filter((word) => word.length > 0)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

export function getOrganizationOverviewUrl(organizationId: number): string {
  return `/organizations/${organizationId}/overview`
}

export function getOrganizationMembersUrl(organizationId: number): string {
  return `/organizations/${organizationId}/members`
}

export function getOrganizationSettingsUrl(organizationId: number): string {
  return `/organizations/${organizationId}/settings`
}

export function getLegacyOrganizationProjectsUrl(
  organizationId: number
): string {
  return `/organizations/${organizationId}/projects`
}

export function getLegacyProjectSummaryUrl(
  organizationId: number,
  projectId: number
): string {
  return `/organizations/${organizationId}/projects/${projectId}/summary`
}

export function getLegacyOrganizationChatsUrl(organizationId: number): string {
  return `/organizations/${organizationId}/chats`
}

export function getLegacyChatUrl(
  organizationId: number,
  chatId: number
): string {
  return `/organizations/${organizationId}/chats/${chatId}`
}
