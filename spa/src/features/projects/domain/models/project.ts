import type { UtcIsoString } from "@/shared/datetime"

export const DEFAULT_PROJECTS_PAGE_SIZE = 12

export type ProjectRoleValue =
  | "CREATOR"
  | "ADMIN"
  | "PRODUCT_OWNER"
  | "SCRUM_MASTER"
  | "DEVELOPER"
  | "EDITOR"
  | "MEMBER"
  | "VIEWER"

export const PROJECT_ASSIGNABLE_ROLES = [
  "ADMIN",
  "PRODUCT_OWNER",
  "SCRUM_MASTER",
  "DEVELOPER",
  "VIEWER",
] as const

export type ProjectAssignableRole = (typeof PROJECT_ASSIGNABLE_ROLES)[number]

export const DEFAULT_INVITE_PROJECT_ROLE: ProjectAssignableRole = "DEVELOPER"

export type ProjectIssuePriority = "low" | "medium" | "high" | "critical"

export interface Project {
  readonly id: number
  readonly organizationId: number
  readonly name: string
  readonly isArchived: boolean
  readonly memberCount: number
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ProjectImageMetadata {
  readonly id: number
  readonly imageVersion: string
  readonly imageUrl: string
}

export interface PaginatedProjects {
  readonly items: readonly Project[]
  readonly totalItems: number
  readonly page: number
  readonly itemsPerPage: number
}

export interface ProjectMemberUser {
  readonly id: number
  readonly email: string
  readonly username?: string
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ProjectMemberCandidate {
  readonly userId: number
  readonly email: string
  readonly username?: string
  readonly isBlocked: boolean
  readonly imageUrl?: string | null
}

export interface ProjectMember {
  readonly id: number
  readonly projectId: number
  readonly member: ProjectMemberUser
  readonly role: ProjectRoleValue | null
  readonly isBlocked: boolean
  readonly joinedAt: UtcIsoString
}

export interface ProjectIssueStatus {
  readonly id: number
  readonly iri: string
  readonly value: string
}

export interface ProjectSummarySprint {
  readonly id: number
  readonly iri: string
  readonly name: string
  readonly isArchived: boolean
  readonly startDate: UtcIsoString | null
  readonly endDate: UtcIsoString | null
}

export interface ProjectOverviewIssue {
  readonly id: number
  readonly key: string
  readonly title: string
  readonly statusIri: string
  readonly statusName?: string
  readonly priority: ProjectIssuePriority
  readonly estimatedMinutes: number
  readonly loggedMinutes: number
  readonly startDate: UtcIsoString | null
  readonly endDate: UtcIsoString | null
  readonly sprintIds: readonly number[]
}

export interface ProjectOverviewSnapshot {
  readonly issues: readonly ProjectOverviewIssue[]
  readonly statuses: readonly ProjectIssueStatus[]
  readonly sprints: readonly ProjectSummarySprint[]
}

export interface ProjectStatusCount {
  readonly status: string
  readonly count: number
}

export interface ProjectOverviewMetrics {
  readonly totalTasks: number
  readonly completedTasks: number
  readonly inProgressTasks: number
  readonly overdueTasks: number
  readonly completionPercentage: number
  readonly timeProgressPercentage: number
  readonly totalLoggedMinutes: number
  readonly totalEstimatedMinutes: number
  readonly statusCounts: readonly ProjectStatusCount[]
  readonly upcomingDeadlines: readonly ProjectOverviewIssue[]
  readonly highPriorityTasks: readonly ProjectOverviewIssue[]
}
