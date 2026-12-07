import type { ProjectMember } from "@/features/projects"
import { m } from "@/paraglide/messages"
import type {
  IssueFilterField,
  IssueFilterOperator,
  IssuePriority,
  IssueResolution,
  IssueSortDirection,
  IssueSortField,
  IssueStatus,
  IssueType,
  SprintStatus,
} from "../domain/models/issue"

export interface IssueEntityLookup {
  readonly statuses: readonly IssueStatus[]
  readonly types: readonly IssueType[]
  readonly resolutions: readonly IssueResolution[]
  readonly members: readonly ProjectMember[]
}

export function formatIssuePriorityLabel(priority: IssuePriority): string {
  switch (priority) {
    case "low":
      return m.issues_priority_low()
    case "medium":
      return m.issues_priority_medium()
    case "high":
      return m.issues_priority_high()
    case "critical":
      return m.issues_priority_critical()
  }
}

export function formatIssueFieldLabel(
  field: IssueFilterField | IssueSortField
): string {
  switch (field) {
    case "title":
      return m.issues_field_title()
    case "description":
      return m.issues_field_description()
    case "priority":
      return m.issues_field_priority()
    case "status":
      return m.issues_field_status()
    case "type":
      return m.issues_field_type()
    case "resolution":
      return m.issues_field_resolution()
    case "assignees":
      return m.issues_field_assignees()
    case "reporter":
      return m.issues_field_reporter()
    case "endDate":
      return m.issues_field_endDate()
    case "estimated":
      return m.issues_field_estimated()
    case "createdAt":
      return m.issues_field_createdAt()
  }
}

export function formatIssueOperatorLabel(
  operator: IssueFilterOperator,
  compact: boolean = false
): string {
  if (compact) {
    switch (operator) {
      case "gt":
        return ">"
      case "lt":
        return "<"
      case "gte":
        return "≥"
      case "lte":
        return "≤"
      default:
        break
    }
  }

  switch (operator) {
    case "exact":
      return m.issues_operator_exact()
    case "partial":
      return m.issues_operator_partial()
    case "before":
      return m.issues_operator_before()
    case "after":
      return m.issues_operator_after()
    case "gt":
      return m.issues_operator_gt()
    case "lt":
      return m.issues_operator_lt()
    case "gte":
      return m.issues_operator_gte()
    case "lte":
      return m.issues_operator_lte()
  }
}

export function formatSortDirectionLabel(
  direction: IssueSortDirection
): string {
  return direction === "asc" ? m.issues_sort_asc() : m.issues_sort_desc()
}

export function formatSprintStatusLabel(status: SprintStatus): string {
  switch (status) {
    case "started":
      return m.board_settings_sprint_status_started()
    case "completed":
      return m.board_settings_sprint_status_completed()
    case "created":
      return m.board_settings_sprint_status_created()
  }
}

export function formatIssueFilterValueLabel(
  field: IssueFilterField,
  value: string,
  lookup: IssueEntityLookup
): string {
  if (field === "priority") {
    if (
      value === "low" ||
      value === "medium" ||
      value === "high" ||
      value === "critical"
    ) {
      return formatIssuePriorityLabel(value)
    }
    return value
  }

  if (field === "status") {
    const match = lookup.statuses.find((item) => item.iri === value)
    return match?.value ?? value
  }

  if (field === "type") {
    const match = lookup.types.find((item) => item.iri === value)
    return match?.value ?? value
  }

  if (field === "resolution") {
    const match = lookup.resolutions.find((item) => item.iri === value)
    return match?.value ?? value
  }

  if (field === "assignees" || field === "reporter") {
    const match = lookup.members.find(
      (entry) => `/core-api/users/${entry.member.id}` === value
    )
    return match?.member.username || match?.member.email || value
  }

  return value
}
