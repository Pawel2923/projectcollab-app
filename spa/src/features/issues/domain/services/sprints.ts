import type { ProjectRoleValue } from "@/features/projects"
import type {
  IssueSprintAssignment,
  ProjectSprint,
  SprintStatus,
} from "../models/issue"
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

const SPRINT_STATUS_PRIORITY: Readonly<Record<SprintStatus, number>> = {
  started: 0,
  created: 1,
  completed: 2,
}

export function resolveIssueAssignedSprint(
  sprintAssignments: readonly IssueSprintAssignment[],
  sprints: readonly ProjectSprint[]
): ProjectSprint | null {
  let bestMatch: ProjectSprint | null = null

  for (const assignment of sprintAssignments) {
    if (assignment.isArchived) {
      continue
    }

    const sprint = sprints.find(
      (candidate) =>
        !candidate.isArchived &&
        (candidate.id === assignment.sprintId ||
          candidate.iri === assignment.sprintIri)
    )
    if (!sprint) {
      continue
    }

    if (
      bestMatch === null ||
      SPRINT_STATUS_PRIORITY[sprint.status] <
        SPRINT_STATUS_PRIORITY[bestMatch.status]
    ) {
      bestMatch = sprint
    }
  }

  return bestMatch
}

export function getAssignableProjectSprints(
  sprints: readonly ProjectSprint[]
): readonly ProjectSprint[] {
  const started: ProjectSprint[] = []
  const created: ProjectSprint[] = []

  for (const sprint of sprints) {
    if (!canAssignIssuesToSprint(sprint)) {
      continue
    }

    if (sprint.status === "started") {
      started.push(sprint)
    } else {
      created.push(sprint)
    }
  }

  return Object.freeze([...started, ...created])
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
