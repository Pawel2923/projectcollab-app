import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import type {
  ProjectIssueStatus,
  ProjectOverviewIssue,
  ProjectOverviewSnapshot,
  ProjectSummarySprint,
} from "../models/project"
import {
  buildGanttTimeline,
  calculateGanttTaskPosition,
  formatUtcDateParam,
  ganttSprintFilterToSelectValue,
  groupGanttIssues,
  parseGanttAnchorDate,
  parseGanttSprintFilter,
  parseGanttViewRange,
  resolveGanttAnchorMs,
  resolveGanttIssueStatusLabel,
  selectValueToGanttSprintFilter,
  serializeGanttAnchorDate,
  serializeGanttSprintFilter,
  serializeGanttViewRange,
  shiftGanttAnchorDate,
} from "./project-gantt"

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

function createSprint(
  overrides: Partial<ProjectSummarySprint> & { readonly id: number }
): ProjectSummarySprint {
  return {
    id: overrides.id,
    iri: overrides.iri ?? `/core-api/sprints/${overrides.id}`,
    name: overrides.name ?? `Sprint ${overrides.id}`,
    isArchived: overrides.isArchived ?? false,
    startDate: overrides.startDate ?? null,
    endDate: overrides.endDate ?? null,
  }
}

describe("project-gantt domain service", () => {
  describe("search param parsing and serialization", () => {
    it("parses valid view ranges and defaults invalid values to week", () => {
      expect(parseGanttViewRange("day")).toBe("day")
      expect(parseGanttViewRange("week")).toBe("week")
      expect(parseGanttViewRange("month")).toBe("month")
      expect(parseGanttViewRange("year")).toBe("week")
      expect(parseGanttViewRange(undefined)).toBe("week")
      expect(parseGanttViewRange(123)).toBe("week")
    })

    it("omits default week range when serializing to search params", () => {
      expect(serializeGanttViewRange("week")).toBeUndefined()
      expect(serializeGanttViewRange("day")).toBe("day")
      expect(serializeGanttViewRange("month")).toBe("month")
    })

    it("parses sprint filters from all, unassigned, numeric IDs, and falls back to all for invalid input", () => {
      expect(parseGanttSprintFilter(undefined)).toEqual({ kind: "all" })
      expect(parseGanttSprintFilter("all")).toEqual({ kind: "all" })
      expect(parseGanttSprintFilter("unassigned")).toEqual({
        kind: "unassigned",
      })
      expect(parseGanttSprintFilter("42")).toEqual({
        kind: "sprint",
        sprintId: 42,
      })
      expect(parseGanttSprintFilter(7)).toEqual({
        kind: "sprint",
        sprintId: 7,
      })
      expect(parseGanttSprintFilter("0")).toEqual({ kind: "all" })
      expect(parseGanttSprintFilter("-5")).toEqual({ kind: "all" })
      expect(parseGanttSprintFilter("not-a-sprint")).toEqual({ kind: "all" })
    })

    it("serializes sprint filters omitting default all and converts to/from select values", () => {
      expect(serializeGanttSprintFilter({ kind: "all" })).toBeUndefined()
      expect(serializeGanttSprintFilter({ kind: "unassigned" })).toBe(
        "unassigned"
      )
      expect(serializeGanttSprintFilter({ kind: "sprint", sprintId: 15 })).toBe(
        "15"
      )

      expect(ganttSprintFilterToSelectValue({ kind: "all" })).toBe("all")
      expect(ganttSprintFilterToSelectValue({ kind: "unassigned" })).toBe(
        "unassigned"
      )
      expect(
        ganttSprintFilterToSelectValue({ kind: "sprint", sprintId: 15 })
      ).toBe("15")

      expect(selectValueToGanttSprintFilter("all")).toEqual({ kind: "all" })
      expect(selectValueToGanttSprintFilter("unassigned")).toEqual({
        kind: "unassigned",
      })
      expect(selectValueToGanttSprintFilter("15")).toEqual({
        kind: "sprint",
        sprintId: 15,
      })
    })

    it("parses valid YYYY-MM-DD anchor dates and rejects malformed or impossible calendar dates", () => {
      expect(parseGanttAnchorDate("2026-12-10")).toBe("2026-12-10")
      expect(parseGanttAnchorDate("2028-02-29")).toBe("2028-02-29")
      expect(parseGanttAnchorDate("2026-02-29")).toBeNull()
      expect(parseGanttAnchorDate("2026-02-31")).toBeNull()
      expect(parseGanttAnchorDate("2026-13-01")).toBeNull()
      expect(parseGanttAnchorDate("12-10-2026")).toBeNull()
      expect(parseGanttAnchorDate("")).toBeNull()
      expect(parseGanttAnchorDate(undefined)).toBeNull()
    })

    it("formats UTC dates, omits today when serializing, and shifts anchor dates by the active range span", () => {
      const nowMs = Date.parse("2026-12-10T15:30:00Z")
      expect(formatUtcDateParam(nowMs)).toBe("2026-12-10")
      expect(serializeGanttAnchorDate(null, "2026-12-10")).toBeUndefined()
      expect(
        serializeGanttAnchorDate("2026-12-10", "2026-12-10")
      ).toBeUndefined()
      expect(serializeGanttAnchorDate("2026-12-24", "2026-12-10")).toBe(
        "2026-12-24"
      )

      expect(resolveGanttAnchorMs(null, nowMs)).toBe(nowMs)
      expect(resolveGanttAnchorMs("2026-12-24", nowMs)).toBe(
        Date.parse("2026-12-24T00:00:00Z")
      )

      expect(shiftGanttAnchorDate("2026-12-10", "day", "next")).toBe(
        "2026-12-24"
      )
      expect(shiftGanttAnchorDate("2026-12-10", "day", "prev")).toBe(
        "2026-11-26"
      )
      expect(shiftGanttAnchorDate("2026-12-10", "week", "next")).toBe(
        "2027-02-04"
      )
      expect(shiftGanttAnchorDate("2026-12-10", "week", "prev")).toBe(
        "2026-10-15"
      )
      expect(shiftGanttAnchorDate("2026-12-10", "month", "next")).toBe(
        "2027-06-08"
      )
      expect(shiftGanttAnchorDate("2026-12-10", "month", "prev")).toBe(
        "2026-06-13"
      )
    })
  })

  describe("buildGanttTimeline", () => {
    const nowMs = Date.parse("2026-12-10T12:00:00Z")

    it("builds 14 daily columns starting 7 days before now for day view", () => {
      const timeline = buildGanttTimeline("day", nowMs)

      expect(timeline.viewRange).toBe("day")
      expect(timeline.totalDays).toBe(14)
      expect(timeline.stepDays).toBe(1)
      expect(timeline.columns).toHaveLength(14)
      expect(timeline.todayMarkerPercent).toBeCloseTo(50, 5)
    })

    it("builds 8 weekly columns spanning 56 days for week view", () => {
      const timeline = buildGanttTimeline("week", nowMs)

      expect(timeline.viewRange).toBe("week")
      expect(timeline.totalDays).toBe(56)
      expect(timeline.stepDays).toBe(7)
      expect(timeline.columns).toHaveLength(8)
      expect(timeline.todayMarkerPercent).toBeCloseTo((7 / 56) * 100, 5)
    })

    it("builds 6 monthly columns spanning 180 days for month view", () => {
      const timeline = buildGanttTimeline("month", nowMs)

      expect(timeline.viewRange).toBe("month")
      expect(timeline.totalDays).toBe(180)
      expect(timeline.stepDays).toBe(30)
      expect(timeline.columns).toHaveLength(6)
      expect(timeline.todayMarkerPercent).toBeCloseTo((7 / 180) * 100, 5)
    })

    it("anchors the timeline to the navigated date and hides todayMarkerPercent when today is outside the window", () => {
      const futureTimeline = buildGanttTimeline("day", nowMs, "2027-01-15")
      expect(futureTimeline.timelineStartMs).toBe(
        Date.parse("2027-01-08T00:00:00Z")
      )
      expect(futureTimeline.todayMarkerPercent).toBeNull()

      const nearbyTimeline = buildGanttTimeline("day", nowMs, "2026-12-12")
      expect(nearbyTimeline.todayMarkerPercent).not.toBeNull()
      expect(nearbyTimeline.todayMarkerPercent!).toBeGreaterThan(0)
      expect(nearbyTimeline.todayMarkerPercent!).toBeLessThan(100)
    })
  })

  describe("calculateGanttTaskPosition", () => {
    const nowMs = Date.parse("2026-12-10T00:00:00Z")
    const timeline = buildGanttTimeline("day", nowMs)

    it("returns null when an issue has neither startDate nor endDate", () => {
      const issue = createIssue({ id: 1, startDate: null, endDate: null })
      expect(calculateGanttTaskPosition(issue, timeline, nowMs)).toBeNull()
    })

    it("calculates percentage left and width for an issue within the timeline", () => {
      // Timeline starts 2026-12-03T00:00:00Z and spans 14 days (end of col 13 is 2026-12-16T00:00:00Z = 13 days span, or 14 days inclusive)
      const issue = createIssue({
        id: 2,
        startDate: "2026-12-10T00:00:00Z" as UtcIsoString,
        endDate: "2026-12-12T00:00:00Z" as UtcIsoString,
      })

      const pos = calculateGanttTaskPosition(issue, timeline, nowMs)
      expect(pos).not.toBeNull()
      expect(pos!.leftPercent).toBeGreaterThan(45)
      expect(pos!.leftPercent).toBeLessThan(56)
      expect(pos!.widthPercent).toBeGreaterThan(10)
    })

    it("gives a 1-day minimum span when startDate equals endDate or endDate is missing", () => {
      const issue = createIssue({
        id: 3,
        startDate: "2026-12-10T00:00:00Z" as UtcIsoString,
        endDate: null,
      })

      const pos = calculateGanttTaskPosition(issue, timeline, nowMs)
      expect(pos).not.toBeNull()
      expect(pos!.widthPercent).toBeGreaterThan(0)
    })

    it("clamps partially overlapping issues to the visible timeline bounds", () => {
      const issue = createIssue({
        id: 4,
        startDate: "2026-11-20T00:00:00Z" as UtcIsoString,
        endDate: "2026-12-06T00:00:00Z" as UtcIsoString,
      })

      const pos = calculateGanttTaskPosition(issue, timeline, nowMs)
      expect(pos).not.toBeNull()
      expect(pos!.leftPercent).toBe(0)
      expect(pos!.widthPercent).toBeGreaterThan(0)
      expect(pos!.widthPercent).toBeLessThan(100)
    })

    it("returns null for issues completely outside the visible timeline", () => {
      const pastIssue = createIssue({
        id: 5,
        startDate: "2026-01-01T00:00:00Z" as UtcIsoString,
        endDate: "2026-01-05T00:00:00Z" as UtcIsoString,
      })
      const futureIssue = createIssue({
        id: 6,
        startDate: "2027-06-01T00:00:00Z" as UtcIsoString,
        endDate: "2027-06-05T00:00:00Z" as UtcIsoString,
      })

      expect(calculateGanttTaskPosition(pastIssue, timeline, nowMs)).toBeNull()
      expect(
        calculateGanttTaskPosition(futureIssue, timeline, nowMs)
      ).toBeNull()
    })
  })

  describe("groupGanttIssues", () => {
    const snapshot: ProjectOverviewSnapshot = {
      statuses: [
        { id: 1, iri: "/core-api/issue_statuses/1", value: "In progress" },
      ],
      sprints: [
        createSprint({ id: 10, name: "Sprint 1" }),
        createSprint({ id: 20, name: "Sprint 2" }),
        createSprint({ id: 30, name: "Archived Sprint", isArchived: true }),
      ],
      issues: [
        createIssue({ id: 1, sprintIds: [10] }),
        createIssue({ id: 2, sprintIds: [10, 20] }),
        createIssue({ id: 3, sprintIds: [30] }), // only in archived sprint => unassigned
        createIssue({ id: 4, sprintIds: [] }),
      ],
    }

    it("excludes archived sprints and groups issues under active sprints and unassigned for all filter", () => {
      const result = groupGanttIssues(snapshot, { kind: "all" })

      expect(result.activeSprints).toEqual([
        { id: 10, name: "Sprint 1" },
        { id: 20, name: "Sprint 2" },
      ])
      expect(result.hasUnassignedIssues).toBe(true)
      expect(result.groups).toHaveLength(3)
      expect(result.groups[0]).toMatchObject({
        key: "sprint-10",
        sprintId: 10,
        name: "Sprint 1",
        isUnassigned: false,
      })
      expect(result.groups[0]?.issues.map((i) => i.id)).toEqual([1, 2])
      expect(result.groups[1]?.issues.map((i) => i.id)).toEqual([2])
      expect(result.groups[2]).toMatchObject({
        key: "unassigned",
        sprintId: null,
        isUnassigned: true,
      })
      expect(result.groups[2]?.issues.map((i) => i.id)).toEqual([3, 4])
    })

    it("returns only the matching sprint group when filtered by sprintId", () => {
      const result = groupGanttIssues(snapshot, {
        kind: "sprint",
        sprintId: 20,
      })

      expect(result.groups).toHaveLength(1)
      expect(result.groups[0]?.sprintId).toBe(20)
      expect(result.groups[0]?.issues.map((i) => i.id)).toEqual([2])
    })

    it("returns only unassigned issues when filtered by unassigned", () => {
      const result = groupGanttIssues(snapshot, { kind: "unassigned" })

      expect(result.groups).toHaveLength(1)
      expect(result.groups[0]?.isUnassigned).toBe(true)
      expect(result.groups[0]?.issues.map((i) => i.id)).toEqual([3, 4])
    })
  })

  describe("resolveGanttIssueStatusLabel", () => {
    const statuses: readonly ProjectIssueStatus[] = [
      { id: 1, iri: "/core-api/issue_statuses/1", value: "In progress" },
    ]

    it("prefers statusName, then status lookup by IRI, then fallback", () => {
      expect(
        resolveGanttIssueStatusLabel(
          createIssue({ id: 1, statusName: "Done" }),
          statuses
        )
      ).toBe("Done")
      expect(
        resolveGanttIssueStatusLabel(
          createIssue({ id: 2, statusIri: "/core-api/issue_statuses/1" }),
          statuses
        )
      ).toBe("In progress")
      expect(
        resolveGanttIssueStatusLabel(
          createIssue({ id: 3, statusIri: "/core-api/issue_statuses/99" }),
          statuses,
          "Unknown"
        )
      ).toBe("Unknown")
    })
  })
})
