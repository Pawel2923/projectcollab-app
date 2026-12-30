import type { UtcIsoString } from "@/shared/datetime"

export type IssuePriority = "low" | "medium" | "high" | "critical"

export type SprintStatus = "created" | "started" | "completed"

export interface IssueUserSummary {
  readonly id: number
  readonly iri: string
  readonly email: string
  readonly username?: string
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface IssueStatus {
  readonly id: number
  readonly iri: string
  readonly value: string
}

export interface IssueType {
  readonly id: number
  readonly iri: string
  readonly value: string
}

export interface IssueResolution {
  readonly id: number
  readonly iri: string
  readonly value: string
}

export interface ProjectSprint {
  readonly id: number
  readonly iri: string
  readonly name: string
  readonly goal: string | null
  readonly status: SprintStatus
  readonly isArchived: boolean
  readonly startDate: UtcIsoString | null
  readonly endDate: UtcIsoString | null
  readonly createdAt?: UtcIsoString | null
  readonly updatedAt?: UtcIsoString | null
}

export interface IssueSprintAssignment {
  readonly id: number
  readonly sprintId: number
  readonly sprintIri: string
  readonly isArchived: boolean
}

export interface BoardIssue {
  readonly id: number
  readonly iri: string
  readonly key: string
  readonly title: string
  readonly description: string | null
  readonly statusIri: string
  readonly statusId: number
  readonly typeIri: string
  readonly resolutionIri: string | null
  readonly priority: IssuePriority
  readonly estimatedMinutes: number | null
  readonly loggedMinutes: number | null
  readonly startDate: UtcIsoString | null
  readonly endDate: UtcIsoString | null
  readonly createdAt: UtcIsoString
  readonly reporter: IssueUserSummary | null
  readonly assignees: readonly IssueUserSummary[]
  readonly parentIssueIri: string | null
  readonly sprintAssignments: readonly IssueSprintAssignment[]
  readonly isArchived: boolean
}

export interface IssueReference {
  readonly id: number
  readonly iri: string
  readonly key: string
  readonly title: string
  readonly isArchived: boolean
}

export interface IssueAttachment {
  readonly id: number
  readonly iri: string
  readonly type: string
  readonly path: string
  readonly filename: string
  readonly pendingScan: boolean
  readonly uploadedAt: UtcIsoString
}

export interface IssueDetail extends BoardIssue {
  readonly projectId: number
  readonly updatedAt: UtcIsoString | null
  readonly parentIssue: IssueReference | null
  readonly children: readonly IssueReference[]
  readonly relatedIssues: readonly IssueReference[]
  readonly relatedByIssues: readonly IssueReference[]
  readonly attachments: readonly IssueAttachment[]
}

export interface IssueComment {
  readonly id: number
  readonly iri: string
  readonly content: string
  readonly createdAt: UtcIsoString
  readonly updatedAt: UtcIsoString | null
  readonly isArchived: boolean
  readonly commenter: IssueUserSummary | null
}

export type IssueSortField = "title" | "endDate" | "priority" | "createdAt"

export type IssueSortDirection = "asc" | "desc"

export interface IssueSortOption {
  readonly sortBy: IssueSortField
  readonly sortOrder: IssueSortDirection
}

export type IssueFilterField =
  | "title"
  | "description"
  | "priority"
  | "status"
  | "type"
  | "resolution"
  | "assignees"
  | "reporter"
  | "endDate"
  | "estimated"

export type IssueFilterOperator =
  "exact" | "partial" | "before" | "after" | "gt" | "lt" | "gte" | "lte"

export interface IssueFilterOption {
  readonly field: IssueFilterField
  readonly operator: IssueFilterOperator
  readonly value: string
}

export interface KanbanColumnGroup {
  readonly status: IssueStatus
  readonly issues: readonly BoardIssue[]
}
