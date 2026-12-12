import type { ProjectOverviewIssue } from "./project"

export const GANTT_VIEW_RANGES = ["day", "week", "month"] as const

export type GanttViewRange = (typeof GANTT_VIEW_RANGES)[number]

export const DEFAULT_GANTT_VIEW_RANGE: GanttViewRange = "week"

export type GanttNavigationDirection = "prev" | "next"

export type GanttSprintFilter =
  | { readonly kind: "all" }
  | { readonly kind: "unassigned" }
  | { readonly kind: "sprint"; readonly sprintId: number }

export const DEFAULT_GANTT_SPRINT_FILTER: GanttSprintFilter = Object.freeze({
  kind: "all",
})

export interface GanttTimelineColumn {
  readonly index: number
  readonly startMs: number
  readonly endMs: number
}

export interface GanttTimeline {
  readonly viewRange: GanttViewRange
  readonly totalDays: number
  readonly stepDays: number
  readonly timelineStartMs: number
  readonly timelineEndMs: number
  readonly todayMarkerPercent: number | null
  readonly columns: readonly GanttTimelineColumn[]
}

export interface GanttTaskBarPosition {
  readonly leftPercent: number
  readonly widthPercent: number
}

export interface GanttSprintGroup {
  readonly key: string
  readonly sprintId: number | null
  readonly name: string
  readonly isUnassigned: boolean
  readonly issues: readonly ProjectOverviewIssue[]
}

export interface GroupedGanttIssues {
  readonly activeSprints: readonly {
    readonly id: number
    readonly name: string
  }[]
  readonly groups: readonly GanttSprintGroup[]
  readonly hasUnassignedIssues: boolean
}
