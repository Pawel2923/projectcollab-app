import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import type {
  ProjectIssueStatus,
  ProjectOverviewIssue,
} from "../models/project"
import {
  calculateProjectOverviewMetrics,
  formatTrackedDuration,
} from "./project-overview"

const STATUSES: readonly ProjectIssueStatus[] = [
  { id: 1, iri: "/core-api/issue_statuses/1", value: "Do zrobienia" },
  { id: 2, iri: "/core-api/issue_statuses/2", value: "W trakcie" },
  { id: 3, iri: "/core-api/issue_statuses/3", value: "W toku" },
  { id: 4, iri: "/core-api/issue_statuses/4", value: "Gotowe" },
]

function createIssue(
  overrides: Partial<ProjectOverviewIssue> & { readonly id: number }
): ProjectOverviewIssue {
  return {
    id: overrides.id,
    key: overrides.key ?? `PRJ-${overrides.id}`,
    title: overrides.title ?? `Task ${overrides.id}`,
    statusIri: overrides.statusIri ?? "/core-api/issue_statuses/1",
    statusName: overrides.statusName,
    priority: overrides.priority ?? "medium",
    estimatedMinutes: overrides.estimatedMinutes ?? 0,
    loggedMinutes: overrides.loggedMinutes ?? 0,
    startDate: overrides.startDate ?? null,
    endDate: overrides.endDate ?? null,
    sprintIds: overrides.sprintIds ?? [],
  }
}

describe("project-overview", () => {
  it("computes KPI metrics, recognizes both 'W trakcie' and 'W toku' as in-progress, and excludes completed tasks from overdue count", () => {
    const nowMs = Date.parse("2026-12-07T12:00:00Z")
    const issues: readonly ProjectOverviewIssue[] = [
      createIssue({
        id: 1,
        statusIri: "/core-api/issue_statuses/4", // Gotowe
        priority: "low",
        estimatedMinutes: 120,
        loggedMinutes: 120,
        endDate: "2026-12-01T10:00:00Z" as UtcIsoString, // past, but done => not overdue
      }),
      createIssue({
        id: 2,
        statusIri: "/core-api/issue_statuses/2", // W trakcie
        priority: "high",
        estimatedMinutes: 180,
        loggedMinutes: 90,
        endDate: "2026-12-06T10:00:00Z" as UtcIsoString, // past & not done => overdue
      }),
      createIssue({
        id: 3,
        statusIri: "/core-api/issue_statuses/3", // W toku
        priority: "critical",
        estimatedMinutes: 100,
        loggedMinutes: 50,
        endDate: "2026-12-10T15:00:00Z" as UtcIsoString,
      }),
      createIssue({
        id: 4,
        statusIri: "/core-api/issue_statuses/1", // Do zrobienia
        priority: "medium",
        estimatedMinutes: 0,
        loggedMinutes: 0,
        endDate: null,
      }),
    ]

    const metrics = calculateProjectOverviewMetrics(
      { issues, statuses: STATUSES, sprints: [] },
      nowMs
    )

    expect(metrics.totalTasks).toBe(4)
    expect(metrics.completedTasks).toBe(1)
    expect(metrics.inProgressTasks).toBe(2)
    expect(metrics.overdueTasks).toBe(1)
    expect(metrics.completionPercentage).toBe(25)
    expect(metrics.totalLoggedMinutes).toBe(260)
    expect(metrics.totalEstimatedMinutes).toBe(400)
    expect(metrics.timeProgressPercentage).toBe(65)
    expect(metrics.statusCounts).toEqual([
      { status: "Do zrobienia", count: 1 },
      { status: "W trakcie", count: 1 },
      { status: "W toku", count: 1 },
      { status: "Gotowe", count: 1 },
    ])
    expect(metrics.highPriorityTasks.map((i) => i.id)).toEqual([2, 3])
    expect(metrics.upcomingDeadlines.map((i) => i.id)).toEqual([1, 2, 3])
  })

  it("limits upcoming deadlines to the 5 earliest end dates", () => {
    const nowMs = Date.parse("2026-12-01T00:00:00Z")
    const issues = [6, 2, 5, 1, 4, 3].map((day) =>
      createIssue({
        id: day,
        endDate: `2026-12-0${day}T12:00:00Z` as UtcIsoString,
      })
    )

    const metrics = calculateProjectOverviewMetrics(
      { issues, statuses: STATUSES, sprints: [] },
      nowMs
    )

    expect(metrics.upcomingDeadlines.map((i) => i.id)).toEqual([1, 2, 3, 4, 5])
  })

  it("returns zeroed metrics for empty snapshots", () => {
    const metrics = calculateProjectOverviewMetrics(
      { issues: [], statuses: [], sprints: [] },
      Date.parse("2026-12-07T12:00:00Z")
    )

    expect(metrics).toEqual({
      totalTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      overdueTasks: 0,
      completionPercentage: 0,
      timeProgressPercentage: 0,
      totalLoggedMinutes: 0,
      totalEstimatedMinutes: 0,
      statusCounts: [],
      upcomingDeadlines: [],
      highPriorityTasks: [],
    })
  })

  it("formats minute durations cleanly into hours and minutes", () => {
    expect(formatTrackedDuration(0)).toBe("0m")
    expect(formatTrackedDuration(-10)).toBe("0m")
    expect(formatTrackedDuration(45)).toBe("45m")
    expect(formatTrackedDuration(60)).toBe("1h")
    expect(formatTrackedDuration(150)).toBe("2h 30m")
  })
})
