import { parseUtcInstant } from "@/shared/datetime"
import type {
  ProjectIssuePriority,
  ProjectOverviewIssue,
  ProjectOverviewMetrics,
  ProjectOverviewSnapshot,
  ProjectStatusCount,
} from "../models/project"

const COMPLETED_STATUS_NAMES: ReadonlySet<string> = new Set([
  "done",
  "completed",
  "closed",
  "zakończone",
  "gotowe",
  "ready",
])

const IN_PROGRESS_STATUS_NAMES: ReadonlySet<string> = new Set([
  "in_progress",
  "in progress",
  "w toku",
  "w trakcie",
  "realizacja",
  "doing",
])

const HIGH_PRIORITIES: ReadonlySet<ProjectIssuePriority> = new Set([
  "high",
  "critical",
])

const UPCOMING_DEADLINES_LIMIT = 5

function extractFallbackStatusLabel(statusIri: string): string {
  const match = statusIri.match(/\/([^/]+)\/?$/)
  return match?.[1] ?? "Unknown"
}

export function formatTrackedDuration(totalMinutes: number): string {
  const normalized = Math.max(0, Math.round(totalMinutes))
  if (normalized === 0) {
    return "0m"
  }

  const hours = Math.floor(normalized / 60)
  const minutes = normalized % 60

  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}m`
  }
  if (hours > 0) {
    return `${hours}h`
  }
  return `${minutes}m`
}

export function calculateProjectOverviewMetrics(
  snapshot: ProjectOverviewSnapshot,
  nowMs: number
): ProjectOverviewMetrics {
  const statusByIri = new Map<string, string>()
  for (const status of snapshot.statuses) {
    statusByIri.set(status.iri, status.value)
  }

  let completedTasks = 0
  let inProgressTasks = 0
  let overdueTasks = 0
  let totalLoggedMinutes = 0
  let totalEstimatedMinutes = 0

  const countsByStatus = new Map<string, number>()
  const highPriorityTasks: ProjectOverviewIssue[] = []
  const withDeadlines: Array<{
    readonly issue: ProjectOverviewIssue
    readonly timestamp: number
  }> = []

  for (const issue of snapshot.issues) {
    const resolvedStatus =
      statusByIri.get(issue.statusIri) ??
      issue.statusName ??
      extractFallbackStatusLabel(issue.statusIri)
    const normalizedStatus = resolvedStatus.trim().toLowerCase()

    countsByStatus.set(
      resolvedStatus,
      (countsByStatus.get(resolvedStatus) ?? 0) + 1
    )

    const isDone = COMPLETED_STATUS_NAMES.has(normalizedStatus)
    if (isDone) {
      completedTasks += 1
    }

    if (IN_PROGRESS_STATUS_NAMES.has(normalizedStatus)) {
      inProgressTasks += 1
    }

    if (issue.endDate !== null) {
      const parsedEndDate = parseUtcInstant(issue.endDate)
      if (parsedEndDate !== null) {
        const endTime = parsedEndDate.getTime()
        if (endTime < nowMs && !isDone) {
          overdueTasks += 1
        }
        withDeadlines.push({ issue, timestamp: endTime })
      }
    }

    totalLoggedMinutes += Math.max(0, issue.loggedMinutes)
    totalEstimatedMinutes += Math.max(0, issue.estimatedMinutes)

    if (HIGH_PRIORITIES.has(issue.priority)) {
      highPriorityTasks.push(issue)
    }
  }

  const totalTasks = snapshot.issues.length
  const completionPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
  const timeProgressPercentage =
    totalEstimatedMinutes > 0
      ? Math.round((totalLoggedMinutes / totalEstimatedMinutes) * 100)
      : 0

  const statusCounts: ProjectStatusCount[] = []
  const seenStatuses = new Set<string>()
  for (const status of snapshot.statuses) {
    const count = countsByStatus.get(status.value)
    if (count !== undefined && !seenStatuses.has(status.value)) {
      seenStatuses.add(status.value)
      statusCounts.push(Object.freeze({ status: status.value, count }))
    }
  }
  for (const [status, count] of countsByStatus.entries()) {
    if (!seenStatuses.has(status)) {
      seenStatuses.add(status)
      statusCounts.push(Object.freeze({ status, count }))
    }
  }

  const upcomingDeadlines = withDeadlines
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(0, UPCOMING_DEADLINES_LIMIT)
    .map((entry) => entry.issue)

  return Object.freeze({
    totalTasks,
    completedTasks,
    inProgressTasks,
    overdueTasks,
    completionPercentage,
    timeProgressPercentage,
    totalLoggedMinutes,
    totalEstimatedMinutes,
    statusCounts: Object.freeze(statusCounts),
    upcomingDeadlines: Object.freeze(upcomingDeadlines),
    highPriorityTasks: Object.freeze(highPriorityTasks),
  })
}
