import type { ProjectMember, ProjectRoleValue } from "@/features/projects"
import type { IssueComment } from "../models/issue"

const PROJECT_ADMIN_ROLES: ReadonlySet<ProjectRoleValue> = new Set([
  "CREATOR",
  "PRODUCT_OWNER",
  "ADMIN",
])

const DELETE_ISSUE_ROLES: ReadonlySet<ProjectRoleValue> = new Set([
  "CREATOR",
  "PRODUCT_OWNER",
  "ADMIN",
  "SCRUM_MASTER",
  "DEVELOPER",
  "EDITOR",
])

const CREATE_COMMENT_ROLES: ReadonlySet<ProjectRoleValue> = new Set([
  "CREATOR",
  "PRODUCT_OWNER",
  "ADMIN",
  "SCRUM_MASTER",
  "DEVELOPER",
  "EDITOR",
  "MEMBER",
])

export interface IssuePermissionContext {
  readonly projectMembers: readonly ProjectMember[]
  readonly currentUserId: number | null | undefined
  readonly currentUserRoles?: readonly string[]
  readonly canManageOrganization?: boolean
}

function findActiveMembership(
  projectMembers: readonly ProjectMember[],
  currentUserId: number | null | undefined
): ProjectMember | null {
  if (typeof currentUserId !== "number") {
    return null
  }

  const membership = projectMembers.find(
    (entry) => entry.member.id === currentUserId
  )
  if (!membership || membership.isBlocked || membership.role === null) {
    return null
  }

  return membership
}

export function canDeleteProjectIssue({
  projectMembers,
  currentUserId,
  currentUserRoles = [],
  canManageOrganization = false,
}: IssuePermissionContext): boolean {
  if (currentUserRoles.includes("ROLE_ADMIN") || canManageOrganization) {
    return true
  }

  const membership = findActiveMembership(projectMembers, currentUserId)
  return membership?.role ? DELETE_ISSUE_ROLES.has(membership.role) : false
}

export function canCreateIssueComment({
  projectMembers,
  currentUserId,
  currentUserRoles = [],
  canManageOrganization = false,
}: IssuePermissionContext): boolean {
  if (currentUserRoles.includes("ROLE_ADMIN") || canManageOrganization) {
    return true
  }

  const membership = findActiveMembership(projectMembers, currentUserId)
  return membership?.role ? CREATE_COMMENT_ROLES.has(membership.role) : false
}

function hasProjectAdminAccess({
  projectMembers,
  currentUserId,
  currentUserRoles = [],
  canManageOrganization = false,
}: IssuePermissionContext): boolean {
  if (currentUserRoles.includes("ROLE_ADMIN") || canManageOrganization) {
    return true
  }

  const membership = findActiveMembership(projectMembers, currentUserId)
  return membership?.role ? PROJECT_ADMIN_ROLES.has(membership.role) : false
}

export function canManageIssueComment(
  context: IssuePermissionContext,
  comment: IssueComment
): boolean {
  if (hasProjectAdminAccess(context)) {
    return true
  }

  const membership = findActiveMembership(
    context.projectMembers,
    context.currentUserId
  )
  if (!membership) {
    return false
  }

  return (
    typeof context.currentUserId === "number" &&
    comment.commenter?.id === context.currentUserId
  )
}
