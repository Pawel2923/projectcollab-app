import type { ProjectRoleValue } from "@/features/projects"
import type { ProjectSprint } from "../models/issue"
import type { IssuePermissionContext } from "./issue-permissions"

const MANAGE_SPRINTS_ROLES: ReadonlySet<ProjectRoleValue> = new Set([
  "CREATOR",
  "PRODUCT_OWNER",
  "ADMIN",
  "SCRUM_MASTER",
])

export interface SegregatedSprints {
  readonly started: readonly ProjectSprint[]
  readonly created: readonly ProjectSprint[]
  readonly completed: readonly ProjectSprint[]
  readonly archived: readonly ProjectSprint[]
}

export function segregateSprintsByStatus(
  sprints: readonly ProjectSprint[]
): SegregatedSprints {
  const started: ProjectSprint[] = []
  const created: ProjectSprint[] = []
  const completed: ProjectSprint[] = []
  const archived: ProjectSprint[] = []

  for (const sprint of sprints) {
    if (sprint.isArchived) {
      archived.push(sprint)
      continue
    }

    switch (sprint.status) {
      case "started":
        started.push(sprint)
        break
      case "created":
        created.push(sprint)
        break
      case "completed":
        completed.push(sprint)
        break
    }
  }

  return Object.freeze({
    started: Object.freeze(started),
    created: Object.freeze(created),
    completed: Object.freeze(completed),
    archived: Object.freeze(archived),
  })
}

export function hasActiveProjectSprint(
  sprints: readonly ProjectSprint[]
): boolean {
  return sprints.some(
    (sprint) => sprint.status === "started" && !sprint.isArchived
  )
}

export function canActivateSprintStatus(
  sprint: ProjectSprint,
  hasActiveSprint: boolean
): boolean {
  if (sprint.isArchived) {
    return false
  }
  return !hasActiveSprint || sprint.status === "started"
}

export function canAssignIssuesToSprint(sprint: ProjectSprint): boolean {
  return (
    !sprint.isArchived &&
    (sprint.status === "created" || sprint.status === "started")
  )
}

export function canManageProjectSprints({
  projectMembers,
  currentUserId,
  currentUserRoles = [],
  canManageOrganization = false,
}: IssuePermissionContext): boolean {
  if (currentUserRoles.includes("ROLE_ADMIN") || canManageOrganization) {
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

  return MANAGE_SPRINTS_ROLES.has(membership.role)
}
