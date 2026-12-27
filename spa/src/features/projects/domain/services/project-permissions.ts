import type {
  ProjectMember,
  ProjectMemberCandidate,
  ProjectRoleValue,
} from "../models/project"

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

const PROJECT_ADMIN_ROLES: ReadonlySet<ProjectRoleValue> = new Set([
  "CREATOR",
  "ADMIN",
  "PRODUCT_OWNER",
])

function hasProjectAdminAccess({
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

  return (
    membership !== undefined &&
    !membership.isBlocked &&
    membership.role !== null &&
    PROJECT_ADMIN_ROLES.has(membership.role)
  )
}

export function canArchiveProject(params: CanManageProjectParams): boolean {
  return hasProjectAdminAccess(params)
}

export function canManageProjectImage(params: CanManageProjectParams): boolean {
  return hasProjectAdminAccess(params)
}

export function canManageProjectMemberRoles(
  params: CanManageProjectParams
): boolean {
  return hasProjectAdminAccess(params)
}

export function canChangeProjectMemberRole(
  member: ProjectMember,
  currentUserId?: number,
  canEditRoles: boolean = true
): boolean {
  if (!canEditRoles) {
    return false
  }
  if (member.role === "CREATOR") {
    return false
  }
  if (currentUserId !== undefined && member.member.id === currentUserId) {
    return false
  }
  return true
}

export function canRemoveProjectMember(
  member: ProjectMember,
  currentUserId?: number,
  canRemove: boolean = true
): boolean {
  if (!canRemove) {
    return false
  }
  if (member.role === "CREATOR") {
    return false
  }
  if (currentUserId !== undefined && member.member.id === currentUserId) {
    return false
  }
  return true
}

export function canInviteProjectMembers(
  params: CanManageProjectParams
): boolean {
  return canManageProject(params)
}

export function filterInvitableProjectCandidates(
  candidates: readonly ProjectMemberCandidate[],
  existingMembers: readonly ProjectMember[],
  searchQuery: string = ""
): readonly ProjectMemberCandidate[] {
  const existingUserIds = new Set(
    existingMembers.map((entry) => entry.member.id)
  )
  const normalizedQuery = searchQuery.trim().toLowerCase()

  return candidates.filter((candidate) => {
    if (candidate.isBlocked || existingUserIds.has(candidate.userId)) {
      return false
    }
    if (!normalizedQuery) {
      return true
    }
    return (
      candidate.email.toLowerCase().includes(normalizedQuery) ||
      (candidate.username?.toLowerCase().includes(normalizedQuery) ?? false)
    )
  })
}
