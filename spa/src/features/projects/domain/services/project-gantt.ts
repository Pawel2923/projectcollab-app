import {
  DEFAULT_GANTT_SPRINT_FILTER,
  DEFAULT_GANTT_VIEW_RANGE,
  GANTT_VIEW_RANGES,
  type GanttNavigationDirection,
  type GanttSprintFilter,
  type GanttSprintGroup,
  type GanttTaskBarPosition,
  type GanttTimeline,
  type GanttTimelineColumn,
  type GanttViewRange,
  type GroupedGanttIssues,
} from "../models/gantt"
import type {
  ProjectIssueStatus,
  ProjectOverviewIssue,
  ProjectOverviewSnapshot,
} from "../models/project"

const MS_PER_DAY = 24 * 60 * 60 * 1000
const TIMELINE_LOOKBACK_DAYS = 7

const VALID_VIEW_RANGES: ReadonlySet<string> = new Set<GanttViewRange>(
  GANTT_VIEW_RANGES
)

interface TimelineRangeConfig {
  readonly totalDays: number
  readonly stepDays: number
}

const TIMELINE_RANGE_CONFIG: Readonly<
  Record<GanttViewRange, TimelineRangeConfig>
> = Object.freeze({
  day: Object.freeze({ totalDays: 14, stepDays: 1 }),
  week: Object.freeze({ totalDays: 56, stepDays: 7 }),
  month: Object.freeze({ totalDays: 180, stepDays: 30 }),
})

export function parseGanttViewRange(raw: unknown): GanttViewRange {
  if (typeof raw === "string" && VALID_VIEW_RANGES.has(raw)) {
    return raw as GanttViewRange
  }
  return DEFAULT_GANTT_VIEW_RANGE
}

export function serializeGanttViewRange(
  range: GanttViewRange
): GanttViewRange | undefined {
  return range === DEFAULT_GANTT_VIEW_RANGE ? undefined : range
}

export function parseGanttSprintFilter(raw: unknown): GanttSprintFilter {
  if (raw === "unassigned") {
    return Object.freeze({ kind: "unassigned" })
  }

  if (typeof raw === "number" && Number.isSafeInteger(raw) && raw > 0) {
    return Object.freeze({ kind: "sprint", sprintId: raw })
  }

  if (typeof raw === "string" && /^\d+$/.test(raw)) {
    const parsed = Number.parseInt(raw, 10)
    if (Number.isSafeInteger(parsed) && parsed > 0) {
      return Object.freeze({ kind: "sprint", sprintId: parsed })
    }
  }

  return DEFAULT_GANTT_SPRINT_FILTER
}

export function serializeGanttSprintFilter(
  filter: GanttSprintFilter
): string | undefined {
  switch (filter.kind) {
    case "all":
      return undefined
    case "unassigned":
      return "unassigned"
    case "sprint":
      return String(filter.sprintId)
  }
}

export function ganttSprintFilterToSelectValue(
  filter: GanttSprintFilter
): string {
  switch (filter.kind) {
    case "all":
      return "all"
    case "unassigned":
      return "unassigned"
    case "sprint":
      return String(filter.sprintId)
  }
}

export function selectValueToGanttSprintFilter(
  value: string
): GanttSprintFilter {
  return parseGanttSprintFilter(value)
}

const ISO_DATE_PARAM_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/

export function formatUtcDateParam(ms: number): string {
  const date = new Date(ms)
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, "0")
  const day = String(date.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function parseGanttAnchorDate(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null
  }

  const match = ISO_DATE_PARAM_REGEX.exec(raw)
  if (!match) {
    return null
  }

  const year = Number.parseInt(match[1] ?? "", 10)
  const month = Number.parseInt(match[2] ?? "", 10)
  const day = Number.parseInt(match[3] ?? "", 10)

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null
  }

  const utcMs = Date.UTC(year, month - 1, day)
  const check = new Date(utcMs)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null
  }

  return raw
}

export function serializeGanttAnchorDate(
  anchorDate: string | null,
  todayDate: string
): string | undefined {
  if (anchorDate === null || anchorDate === todayDate) {
    return undefined
  }
  return anchorDate
}

export function resolveGanttAnchorMs(
  anchorDate: string | null,
  nowMs: number
): number {
  const validated = parseGanttAnchorDate(anchorDate)
  if (validated === null) {
    return nowMs
  }
  return Date.parse(`${validated}T00:00:00Z`)
}

export function shiftGanttAnchorDate(
  currentAnchorDate: string,
  viewRange: GanttViewRange,
  direction: GanttNavigationDirection
): string {
  const { totalDays } = TIMELINE_RANGE_CONFIG[viewRange]
  const baseMs = Date.parse(`${currentAnchorDate}T00:00:00Z`)
  const deltaDays = direction === "next" ? totalDays : -totalDays
  return formatUtcDateParam(baseMs + deltaDays * MS_PER_DAY)
}

export function buildGanttTimeline(
  viewRange: GanttViewRange,
  nowMs: number,
  anchorDate: string | null = null
): GanttTimeline {
  const { totalDays, stepDays } = TIMELINE_RANGE_CONFIG[viewRange]
  const anchorMs = resolveGanttAnchorMs(anchorDate, nowMs)
  const timelineStartMs = anchorMs - TIMELINE_LOOKBACK_DAYS * MS_PER_DAY
  const timelineEndMs = timelineStartMs + totalDays * MS_PER_DAY
  const columnCount = Math.ceil(totalDays / stepDays)

  const columns: GanttTimelineColumn[] = []
  for (let index = 0; index < columnCount; index += 1) {
    const startMs = timelineStartMs + index * stepDays * MS_PER_DAY
    const endMs = startMs + (stepDays - 1) * MS_PER_DAY
    columns.push(Object.freeze({ index, startMs, endMs }))
  }

  const totalDurationMs = timelineEndMs - timelineStartMs
  const rawTodayPercent =
    totalDurationMs > 0
      ? ((nowMs - timelineStartMs) / totalDurationMs) * 100
      : -1
  const todayMarkerPercent =
    rawTodayPercent >= 0 && rawTodayPercent <= 100 ? rawTodayPercent : null

  return Object.freeze({
    viewRange,
    totalDays,
    stepDays,
    timelineStartMs,
    timelineEndMs,
    todayMarkerPercent,
    columns: Object.freeze(columns),
  })
}

export function calculateGanttTaskPosition(
  issue: Pick<ProjectOverviewIssue, "startDate" | "endDate">,
  timeline: GanttTimeline,
  nowMs: number
): GanttTaskBarPosition | null {
  if (!issue.startDate && !issue.endDate) {
    return null
  }

  const parsedStart = issue.startDate ? Date.parse(issue.startDate) : nowMs
  const taskStartMs = Number.isFinite(parsedStart) ? parsedStart : nowMs

  const parsedEnd = issue.endDate ? Date.parse(issue.endDate) : taskStartMs
  let taskEndMs = Number.isFinite(parsedEnd) ? parsedEnd : taskStartMs

  if (taskEndMs <= taskStartMs) {
    taskEndMs = taskStartMs + MS_PER_DAY
  }

  const totalDurationMs = timeline.timelineEndMs - timeline.timelineStartMs
  if (totalDurationMs <= 0) {
    return null
  }

  const rawLeft =
    ((taskStartMs - timeline.timelineStartMs) / totalDurationMs) * 100
  const rawRight =
    ((taskEndMs - timeline.timelineStartMs) / totalDurationMs) * 100

  if (rawRight <= 0 || rawLeft >= 100) {
    return null
  }

  const leftPercent = Math.max(0, rawLeft)
  const rightPercent = Math.min(100, rawRight)
  const widthPercent = rightPercent - leftPercent

  if (widthPercent <= 0) {
    return null
  }

  return Object.freeze({
    leftPercent,
    widthPercent,
  })
}

export function groupGanttIssues(
  snapshot: ProjectOverviewSnapshot,
  filter: GanttSprintFilter
): GroupedGanttIssues {
  const activeSprints = snapshot.sprints.filter((sprint) => !sprint.isArchived)
  const activeSprintIds = new Set(activeSprints.map((sprint) => sprint.id))

  const issuesBySprintId = new Map<number, ProjectOverviewIssue[]>()
  for (const sprint of activeSprints) {
    issuesBySprintId.set(sprint.id, [])
  }

  const unassignedIssues: ProjectOverviewIssue[] = []

  for (const issue of snapshot.issues) {
    const matchedSprintIds = issue.sprintIds.filter((sprintId) =>
      activeSprintIds.has(sprintId)
    )

    if (matchedSprintIds.length === 0) {
      unassignedIssues.push(issue)
      continue
    }

    for (const sprintId of matchedSprintIds) {
      issuesBySprintId.get(sprintId)?.push(issue)
    }
  }

  const groups: GanttSprintGroup[] = []

  if (filter.kind === "all") {
    for (const sprint of activeSprints) {
      groups.push(
        Object.freeze({
          key: `sprint-${sprint.id}`,
          sprintId: sprint.id,
          name: sprint.name,
          isUnassigned: false,
          issues: Object.freeze(issuesBySprintId.get(sprint.id) ?? []),
        })
      )
    }
    if (unassignedIssues.length > 0) {
      groups.push(
        Object.freeze({
          key: "unassigned",
          sprintId: null,
          name: "",
          isUnassigned: true,
          issues: Object.freeze(unassignedIssues),
        })
      )
    }
  } else if (filter.kind === "sprint") {
    const matchedSprint = activeSprints.find(
      (sprint) => sprint.id === filter.sprintId
    )
    if (matchedSprint) {
      groups.push(
        Object.freeze({
          key: `sprint-${matchedSprint.id}`,
          sprintId: matchedSprint.id,
          name: matchedSprint.name,
          isUnassigned: false,
          issues: Object.freeze(issuesBySprintId.get(matchedSprint.id) ?? []),
        })
      )
    }
  } else if (filter.kind === "unassigned" && unassignedIssues.length > 0) {
    groups.push(
      Object.freeze({
        key: "unassigned",
        sprintId: null,
        name: "",
        isUnassigned: true,
        issues: Object.freeze(unassignedIssues),
      })
    )
  }

  return Object.freeze({
    activeSprints: Object.freeze(
      activeSprints.map((sprint) =>
        Object.freeze({ id: sprint.id, name: sprint.name })
      )
    ),
    groups: Object.freeze(groups),
    hasUnassignedIssues: unassignedIssues.length > 0,
  })
}

export function resolveGanttIssueStatusLabel(
  issue: Pick<ProjectOverviewIssue, "statusIri" | "statusName">,
  statuses: readonly ProjectIssueStatus[],
  fallbackLabel: string = "Unknown"
): string {
  if (issue.statusName && issue.statusName.trim().length > 0) {
    return issue.statusName
  }

  const matched = statuses.find((status) => status.iri === issue.statusIri)
  if (matched) {
    return matched.value
  }

  return fallbackLabel
}
