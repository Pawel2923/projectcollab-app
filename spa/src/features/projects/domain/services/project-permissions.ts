import type {
  ProjectMember,
  ProjectMemberCandidate,
  ProjectRoleValue,
} from "../models/project"

const PROJECT_ADMIN_ROLES: ReadonlySet<ProjectRoleValue> = new Set([
  "CREATOR",
  "ADMIN",
  "PRODUCT_OWNER",
])

const EDIT_PROJECT_ROLES: ReadonlySet<ProjectRoleValue> = new Set([
  "CREATOR",
  "ADMIN",
  "PRODUCT_OWNER",
  "SCRUM_MASTER",
  "DEVELOPER",
  "EDITOR",
])

export interface CanManageProjectParams {
  readonly projectMembers: readonly ProjectMember[]
  readonly currentUserId: number | null | undefined
  readonly currentUserRoles?: readonly string[]
  readonly canManageOrganization?: boolean
}

function hasRoleAccess(
  {
    projectMembers,
    currentUserId,
    currentUserRoles = [],
    canManageOrganization = false,
  }: CanManageProjectParams,
  allowedRoles: ReadonlySet<ProjectRoleValue>
): boolean {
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
    allowedRoles.has(membership.role)
  )
}

export function canManageProject(params: CanManageProjectParams): boolean {
  return hasRoleAccess(params, PROJECT_ADMIN_ROLES)
}

export function canManageProjectReports(
  params: CanManageProjectParams
): boolean {
  return hasRoleAccess(params, EDIT_PROJECT_ROLES)
}

export function canArchiveProject(params: CanManageProjectParams): boolean {
  return hasRoleAccess(params, PROJECT_ADMIN_ROLES)
}

export function canManageProjectImage(params: CanManageProjectParams): boolean {
  return hasRoleAccess(params, PROJECT_ADMIN_ROLES)
}

export function canManageProjectMemberRoles(
  params: CanManageProjectParams
): boolean {
  return hasRoleAccess(params, PROJECT_ADMIN_ROLES)
}

export function canChangeProjectMemberRole(
  member: ProjectMember,
  currentUserId?: number,
  canEditRoles: boolean = true,
  canChangeProductOwner: boolean = true
): boolean {
  if (!canEditRoles) {
    return false
  }
  if (member.role === "CREATOR") {
    return false
  }
  if (!canChangeProductOwner && member.role === "PRODUCT_OWNER") {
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
