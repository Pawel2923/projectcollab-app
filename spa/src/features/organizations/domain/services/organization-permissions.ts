import type {
  OrganizationMember,
  OrganizationRoleValue,
} from "../models/organization"

const ORGANIZATION_ROLE_HIERARCHY: Readonly<
  Record<OrganizationRoleValue, readonly OrganizationRoleValue[]>
> = {
  CREATOR: ["CREATOR", "ADMIN", "MEMBER"],
  ADMIN: ["ADMIN", "MEMBER"],
  MEMBER: ["MEMBER"],
}

export interface OrganizationPermissionUser {
  readonly id: number
  readonly roles: readonly string[]
}

export function hasOrganizationPermission(
  userRole: OrganizationRoleValue,
  requiredRole: OrganizationRoleValue
): boolean {
  return ORGANIZATION_ROLE_HIERARCHY[userRole].includes(requiredRole)
}

export function resolveCurrentUserOrganizationRole(
  members: readonly OrganizationMember[],
  currentUserId?: number
): OrganizationRoleValue | null {
  if (currentUserId === undefined) {
    return null
  }

  const membership = members.find((entry) => entry.member.id === currentUserId)
  if (!membership || membership.isBlocked) {
    return null
  }

  return membership.role
}

export function canManageOrganization(
  members: readonly OrganizationMember[],
  currentUser: OrganizationPermissionUser | null | undefined
): boolean {
  if (!currentUser) {
    return false
  }

  if (currentUser.roles.includes("ROLE_ADMIN")) {
    return true
  }

  const role = resolveCurrentUserOrganizationRole(members, currentUser.id)
  if (!role) {
    return false
  }

  return hasOrganizationPermission(role, "ADMIN")
}

const ASSIGNABLE_ORGANIZATION_ROLES: readonly OrganizationRoleValue[] =
  Object.freeze(["ADMIN", "MEMBER"])

export function getAssignableOrganizationRoles(): readonly OrganizationRoleValue[] {
  return ASSIGNABLE_ORGANIZATION_ROLES
}

export function canChangeOrganizationMemberRole(
  member: OrganizationMember,
  currentUserId?: number
): boolean {
  if (member.role === "CREATOR") {
    return false
  }
  if (currentUserId !== undefined && member.member.id === currentUserId) {
    return false
  }
  return true
}

export function canRemoveOrganizationMember(
  member: OrganizationMember,
  currentUserId?: number
): boolean {
  if (member.role === "CREATOR") {
    return false
  }
  if (currentUserId !== undefined && member.member.id === currentUserId) {
    return false
  }
  return true
}

export function getSelectableOrganizationMembers(
  members: readonly OrganizationMember[],
  currentUserId?: number
): readonly OrganizationMember[] {
  return members.filter((member) =>
    canChangeOrganizationMemberRole(member, currentUserId)
  )
}
