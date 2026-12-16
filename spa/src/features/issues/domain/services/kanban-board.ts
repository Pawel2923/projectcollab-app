import type { ProjectMember, ProjectRoleValue } from "@/features/projects"
import type {
  BoardIssue,
  IssueStatus,
  KanbanColumnGroup,
  ProjectSprint,
} from "../models/issue"

const EDIT_ISSUES_ROLES: ReadonlySet<ProjectRoleValue> = new Set([
  "CREATOR",
  "PRODUCT_OWNER",
  "ADMIN",
  "SCRUM_MASTER",
  "DEVELOPER",
  "EDITOR",
])

const CREATE_ISSUES_ROLES: ReadonlySet<ProjectRoleValue> = new Set([
  "CREATOR",
  "PRODUCT_OWNER",
  "ADMIN",
  "SCRUM_MASTER",
  "DEVELOPER",
])

export interface CanEditProjectIssuesParams {
  readonly projectMembers: readonly ProjectMember[]
  readonly currentUserId: number | null | undefined
  readonly currentUserRoles?: readonly string[]
  readonly canManageOrganization?: boolean
}

export interface IssueMoveTarget {
  readonly issueId: number
  readonly targetStatus: IssueStatus
}

function matchesStatus(issue: BoardIssue, status: IssueStatus): boolean {
  if (status.id > 0 && issue.statusId > 0) {
    return issue.statusId === status.id
  }
  return issue.statusIri === status.iri
}

export function groupIssuesByStatus(
  statuses: readonly IssueStatus[],
  issues: readonly BoardIssue[]
): readonly KanbanColumnGroup[] {
  const activeIssues = issues.filter((issue) => !issue.isArchived)

  return statuses.map((status) => ({
    status,
    issues: activeIssues.filter((issue) => matchesStatus(issue, status)),
  }))
}

export function resolveIssueMoveTarget(
  issues: readonly BoardIssue[],
  statuses: readonly IssueStatus[],
  activeIssueIri: string,
  overStatusIri: string
): IssueMoveTarget | null {
  const issue = issues.find((item) => item.iri === activeIssueIri)
  if (!issue) {
    return null
  }

  const targetStatus = statuses.find((item) => item.iri === overStatusIri)
  if (!targetStatus) {
    return null
  }

  if (matchesStatus(issue, targetStatus)) {
    return null
  }

  return {
    issueId: issue.id,
    targetStatus,
  }
}

export function applyOptimisticIssueStatusMove(
  issues: readonly BoardIssue[],
  issueId: number,
  targetStatus: IssueStatus
): readonly BoardIssue[] {
  return issues.map((issue) =>
    issue.id === issueId
      ? {
          ...issue,
          statusId: targetStatus.id,
          statusIri: targetStatus.iri,
        }
      : issue
  )
}

export function canEditProjectIssues({
  projectMembers,
  currentUserId,
  currentUserRoles = [],
  canManageOrganization = false,
}: CanEditProjectIssuesParams): boolean {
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

  return EDIT_ISSUES_ROLES.has(membership.role)
}

export function canCreateProjectIssues({
  projectMembers,
  currentUserId,
  currentUserRoles = [],
  canManageOrganization = false,
}: CanEditProjectIssuesParams): boolean {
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

  return CREATE_ISSUES_ROLES.has(membership.role)
}

export function orderIssueStatuses(
  statuses: readonly IssueStatus[],
  preferredOrderIds: readonly number[]
): readonly IssueStatus[] {
  if (preferredOrderIds.length === 0) {
    return statuses
  }

  const byId = new Map<number, IssueStatus>()
  for (const status of statuses) {
    byId.set(status.id, status)
  }

  const ordered: IssueStatus[] = []
  const seen = new Set<number>()

  for (const id of preferredOrderIds) {
    const match = byId.get(id)
    if (match && !seen.has(id)) {
      ordered.push(match)
      seen.add(id)
    }
  }

  for (const status of statuses) {
    if (!seen.has(status.id)) {
      ordered.push(status)
    }
  }

  return ordered
}

export function reorderStatusIds(
  statuses: readonly IssueStatus[],
  activeId: number,
  overId: number
): readonly number[] {
  const currentIds = statuses.map((status) => status.id)
  if (activeId === overId) {
    return currentIds
  }

  const fromIndex = currentIds.indexOf(activeId)
  const toIndex = currentIds.indexOf(overId)
  if (fromIndex < 0 || toIndex < 0) {
    return currentIds
  }

  const next = [...currentIds]
  const [moved] = next.splice(fromIndex, 1)
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved)
  }
  return next
}

export function findActiveProjectSprint(
  sprints: readonly ProjectSprint[]
): ProjectSprint | null {
  return (
    sprints.find(
      (sprint) => sprint.status === "started" && !sprint.isArchived
    ) ?? null
  )
}
