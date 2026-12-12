import * as React from "react"
import { Link } from "@tanstack/react-router"
import { ChevronDown, ChevronRight } from "lucide-react"
import { m } from "@/paraglide/messages"
import { formatUtcDateTime } from "@/shared/datetime"
import { getAppLocale } from "@/shared/i18n"
import {
  Card,
  CardContent,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui"
import type {
  GanttSprintGroup,
  GanttTimeline,
  GanttTimelineColumn,
  GanttViewRange,
} from "../../domain/models/gantt"
import type {
  ProjectIssueStatus,
  ProjectOverviewIssue,
} from "../../domain/models/project"
import {
  calculateGanttTaskPosition,
  resolveGanttIssueStatusLabel,
} from "../../domain/services/project-gantt"

export interface ProjectGanttChartProps {
  readonly organizationId: number
  readonly projectId: number
  readonly groups: readonly GanttSprintGroup[]
  readonly statuses: readonly ProjectIssueStatus[]
  readonly timeline: GanttTimeline
  readonly nowMs: number
}

function formatColumnLabel(
  column: GanttTimelineColumn,
  viewRange: GanttViewRange,
  locale: string
): { readonly primary: string; readonly secondary?: string } {
  const startDate = new Date(column.startMs)
  const endDate = new Date(column.endMs)

  if (viewRange === "day") {
    return {
      primary: new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
      }).format(startDate),
    }
  }

  if (viewRange === "week") {
    const shortFmt = new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "numeric",
    })
    return {
      primary: m.project_gantt_week_label({ number: String(column.index + 1) }),
      secondary: `${shortFmt.format(startDate)} – ${shortFmt.format(endDate)}`,
    }
  }

  return {
    primary: new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
    }).format(startDate),
  }
}

export function ProjectGanttChart({
  organizationId,
  projectId,
  groups,
  statuses,
  timeline,
  nowMs,
}: ProjectGanttChartProps) {
  const locale = getAppLocale()
  const [collapsedGroups, setCollapsedGroups] = React.useState<
    ReadonlySet<string>
  >(() => new Set())

  const toggleGroup = (groupKey: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(groupKey)) {
        next.delete(groupKey)
      } else {
        next.add(groupKey)
      }
      return next
    })
  }

  const orgIdParam = String(organizationId)
  const projectIdParam = String(projectId)

  const formatIssueDateRange = (issue: ProjectOverviewIssue): string => {
    const noDate = m.project_gantt_tooltip_no_date()
    const startLabel = formatUtcDateTime(issue.startDate, {
      locale,
      preset: "date",
      fallback: noDate,
    })
    const endLabel = formatUtcDateTime(issue.endDate, {
      locale,
      preset: "date",
      fallback: noDate,
    })
    return `${startLabel} – ${endLabel}`
  }

  if (groups.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          {m.project_gantt_empty_state()}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden p-0">
      <CardContent className="p-0">
        <div className="max-h-[600px] overflow-y-auto">
          <div className="flex min-h-[320px]">
            {/* Left Column: Collapsible Sprint & Task List */}
            <div className="flex w-64 shrink-0 flex-col border-r bg-background">
              <div className="sticky top-0 z-20 flex h-12 shrink-0 items-center border-b bg-muted px-4 text-sm font-medium">
                {m.project_gantt_tasks_header()}
              </div>

              <div className="flex-1">
                {groups.map((group) => {
                  const isExpanded = !collapsedGroups.has(group.key)
                  const groupLabel = group.isUnassigned
                    ? m.project_gantt_sprint_unassigned()
                    : group.name

                  return (
                    <div key={group.key}>
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => toggleGroup(group.key)}
                        className="flex h-9 w-full cursor-pointer items-center border-b bg-muted/30 px-4 text-left text-sm font-medium transition-colors hover:bg-muted/50"
                      >
                        {isExpanded ? (
                          <ChevronDown
                            className="mr-2 h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronRight
                            className="mr-2 h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{groupLabel}</span>
                      </button>

                      {isExpanded && (
                        <div>
                          {group.issues.map((issue) => (
                            <Link
                              key={`${group.key}-${issue.id}`}
                              to="/organizations/$organizationId/projects/$projectId/issues/$issueId"
                              params={{
                                organizationId: orgIdParam,
                                projectId: projectIdParam,
                                issueId: String(issue.id),
                              }}
                              title={`${issue.key}: ${issue.title}`}
                              className="flex h-9 items-center truncate border-b pr-4 pl-8 text-sm transition-colors hover:bg-muted/50"
                            >
                              <span className="truncate">
                                {issue.key}: {issue.title}
                              </span>
                            </Link>
                          ))}
                          {group.issues.length === 0 && (
                            <div className="flex h-9 items-center border-b pr-4 pl-8 text-sm text-muted-foreground italic">
                              {m.project_gantt_no_tasks()}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Right Column: Horizontally Scrollable Timeline */}
            <div className="flex-1 overflow-x-auto">
              <div className="flex h-full min-w-[800px] flex-col">
                {/* Timeline Header */}
                <div className="sticky top-0 z-20 flex h-12 shrink-0 border-b bg-muted">
                  {timeline.columns.map((col) => {
                    const label = formatColumnLabel(
                      col,
                      timeline.viewRange,
                      locale
                    )
                    return (
                      <div
                        key={col.index}
                        className="flex flex-1 flex-col justify-center border-r px-2 py-1 text-center text-xs last:border-r-0"
                      >
                        <span className="font-medium">{label.primary}</span>
                        {label.secondary && (
                          <span className="text-muted-foreground">
                            {label.secondary}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Timeline Grid & Task Bars */}
                <div className="relative flex-1">
                  {/* Vertical Grid Lines */}
                  <div
                    className="pointer-events-none absolute inset-0 flex h-full"
                    aria-hidden="true"
                  >
                    {timeline.columns.map((col) => (
                      <div
                        key={col.index}
                        className="h-full flex-1 border-r border-dashed border-border/60 last:border-r-0"
                      />
                    ))}
                  </div>

                  {/* Current Day Marker */}
                  {timeline.todayMarkerPercent !== null && (
                    <div
                      data-slot="gantt-today-marker"
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-destructive"
                      style={{ left: `${timeline.todayMarkerPercent}%` }}
                    >
                      <div className="absolute -top-1 -left-1 h-2 w-2 rounded-full bg-destructive" />
                    </div>
                  )}

                  {/* Task Bars */}
                  <TooltipProvider>
                    <div className="w-full">
                      {groups.map((group) => {
                        const isExpanded = !collapsedGroups.has(group.key)

                        return (
                          <div key={group.key}>
                            {/* Spacer aligned with sprint header row */}
                            <div className="h-9 border-b border-transparent" />

                            {isExpanded &&
                              group.issues.map((issue) => {
                                const position = calculateGanttTaskPosition(
                                  issue,
                                  timeline,
                                  nowMs
                                )
                                const statusLabel =
                                  resolveGanttIssueStatusLabel(
                                    issue,
                                    statuses,
                                    m.project_gantt_tooltip_status_unknown()
                                  )

                                return (
                                  <div
                                    key={`${group.key}-${issue.id}`}
                                    className="relative h-9 w-full border-b border-transparent"
                                  >
                                    {position && (
                                      <Tooltip>
                                        <TooltipTrigger
                                          render={
                                            <Link
                                              to="/organizations/$organizationId/projects/$projectId/issues/$issueId"
                                              params={{
                                                organizationId: orgIdParam,
                                                projectId: projectIdParam,
                                                issueId: String(issue.id),
                                              }}
                                              data-slot="gantt-task-bar"
                                              className="absolute top-1.5 flex h-6 cursor-pointer items-center overflow-hidden rounded-md bg-primary px-2 text-xs font-medium whitespace-nowrap text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                                              style={{
                                                left: `${position.leftPercent}%`,
                                                width: `${position.widthPercent}%`,
                                              }}
                                            >
                                              {issue.key}
                                            </Link>
                                          }
                                        />
                                        <TooltipContent>
                                          <div className="space-y-0.5 text-xs">
                                            <p className="font-semibold">
                                              {issue.title}
                                            </p>
                                            <p>
                                              {m.project_gantt_tooltip_status({
                                                status: statusLabel,
                                              })}
                                            </p>
                                            <p>{formatIssueDateRange(issue)}</p>
                                          </div>
                                        </TooltipContent>
                                      </Tooltip>
                                    )}
                                  </div>
                                )
                              })}

                            {isExpanded && group.issues.length === 0 && (
                              <div className="h-9 border-b border-transparent" />
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </TooltipProvider>
                </div>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
