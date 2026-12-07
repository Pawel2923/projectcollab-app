import type { ProjectMember, ProjectRoleValue } from "../models/project"

const MANAGE_PROJECT_ROLES: ReadonlySet<ProjectRoleValue> = new Set([
  "CREATOR",
  "ADMIN",
  "PRODUCT_OWNER",
  "SCRUM_MASTER",
])

export interface CanManageProjectParams {
  readonly projectMembers: readonly ProjectMember[]
  readonly currentUserId: number | null | undefined
  readonly currentUserRoles?: readonly string[]
  readonly canManageOrganization?: boolean
}

export function canManageProject({
  projectMembers,
  currentUserId,
  currentUserRoles = [],
  canManageOrganization = false,
}: CanManageProjectParams): boolean {
  if (currentUserRoles.includes("ROLE_ADMIN")) {
    return true
  }

  if (canManageOrganization) {
    return true
  }

  if (typeof currentUserId !== "number") {
    return false
  }

  const membership = projectMembers.find(
    (entry) => entry.member.id === currentUserId
  )
  if (!membership || membership.isBlocked || membership.role === null) {
    return false
  }

  return MANAGE_PROJECT_ROLES.has(membership.role)
}

export function canArchiveProject({
  projectMembers,
  currentUserId,
  currentUserRoles = [],
}: Pick<
  CanManageProjectParams,
  "projectMembers" | "currentUserId" | "currentUserRoles"
>): boolean {
  if (currentUserRoles.includes("ROLE_ADMIN")) {
    return true
  }

  if (typeof currentUserId !== "number") {
    return false
  }

  const membership = projectMembers.find(
    (entry) => entry.member.id === currentUserId
  )

  return (
    membership !== undefined &&
    !membership.isBlocked &&
    (membership.role === "CREATOR" ||
      membership.role === "ADMIN" ||
      membership.role === "PRODUCT_OWNER")
  )
}
