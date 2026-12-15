import * as React from "react"
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
} from "lucide-react"
import {
  CalendarOAuthFeedbackBanner,
  ProjectCalendarSyncControl,
  type CalendarOAuthFeedback,
} from "@/features/calendar-sync"
import { m } from "@/paraglide/messages"
import { getAppLocale } from "@/shared/i18n"
import { cn } from "@/shared/lib/utils"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui"
import {
  GANTT_VIEW_RANGES,
  type GanttNavigationDirection,
  type GanttSprintFilter,
  type GanttViewRange,
} from "../../domain/models/gantt"
import {
  buildGanttTimeline,
  formatUtcDateParam,
  ganttSprintFilterToSelectValue,
  groupGanttIssues,
  selectValueToGanttSprintFilter,
} from "../../domain/services/project-gantt"
import { useProjectOverviewQuery } from "../hooks/use-projects"
import { ProjectGanttChart } from "./ProjectGanttChart"

export interface ProjectGanttViewProps {
  readonly organizationId: number
  readonly projectId: number
  readonly sprintFilter: GanttSprintFilter
  readonly viewRange: GanttViewRange
  readonly anchorDate: string | null
  readonly onSprintFilterChange: (filter: GanttSprintFilter) => void
  readonly onViewRangeChange: (range: GanttViewRange) => void
  readonly onNavigateRange: (direction: GanttNavigationDirection) => void
  readonly onResetToToday: () => void
  readonly calendarFeedback?: CalendarOAuthFeedback | null
  readonly onDismissCalendarFeedback?: () => void
  readonly nowMs?: number
}

function getRangeLabel(range: GanttViewRange): string {
  switch (range) {
    case "day":
      return m.project_gantt_range_day()
    case "month":
      return m.project_gantt_range_month()
    case "week":
    default:
      return m.project_gantt_range_week()
  }
}

function ProjectGanttLoadingSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="h-8 w-44 animate-pulse rounded-lg bg-muted" />
        <div className="h-9 w-56 animate-pulse rounded-lg bg-muted" />
      </div>
      <div className="h-[420px] animate-pulse rounded-xl border bg-card/60" />
    </div>
  )
}

export function ProjectGanttView({
  organizationId,
  projectId,
  sprintFilter,
  viewRange,
  anchorDate,
  onSprintFilterChange,
  onViewRangeChange,
  onNavigateRange,
  onResetToToday,
  calendarFeedback = null,
  onDismissCalendarFeedback,
  nowMs,
}: ProjectGanttViewProps) {
  const [mountTime] = React.useState(() => Date.now())
  const effectiveNowMs = nowMs ?? mountTime
  const locale = getAppLocale()
  const overviewQuery = useProjectOverviewQuery(projectId)

  const snapshot = React.useMemo(
    () => overviewQuery.data ?? { issues: [], statuses: [], sprints: [] },
    [overviewQuery.data]
  )

  const grouped = React.useMemo(
    () => groupGanttIssues(snapshot, sprintFilter),
    [snapshot, sprintFilter]
  )

  const timeline = React.useMemo(
    () => buildGanttTimeline(viewRange, effectiveNowMs, anchorDate),
    [viewRange, effectiveNowMs, anchorDate]
  )

  const todayDate = formatUtcDateParam(effectiveNowMs)
  const isAtToday = anchorDate === null || anchorDate === todayDate

  const visiblePeriodLabel = React.useMemo(() => {
    const lastColumn = timeline.columns[timeline.columns.length - 1]
    const periodEndMs = lastColumn ? lastColumn.endMs : timeline.timelineEndMs
    const formatter = new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    return `${formatter.format(new Date(timeline.timelineStartMs))} – ${formatter.format(new Date(periodEndMs))}`
  }, [timeline, locale])

  const selectValue = ganttSprintFilterToSelectValue(sprintFilter)

  const selectedSprintLabel = React.useMemo(() => {
    if (sprintFilter.kind === "all") {
      return m.project_gantt_sprint_all()
    }
    if (sprintFilter.kind === "unassigned") {
      return m.project_gantt_sprint_unassigned()
    }
    const matched = grouped.activeSprints.find(
      (sprint) => sprint.id === sprintFilter.sprintId
    )
    return matched?.name ?? m.project_gantt_sprint_filter_placeholder()
  }, [sprintFilter, grouped.activeSprints])

  if (overviewQuery.isLoading) {
    return <ProjectGanttLoadingSkeleton />
  }

  if (overviewQuery.isError) {
    return (
      <Card className="mx-auto max-w-lg text-center" role="alert">
        <CardHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold tracking-tight">
            {m.project_gantt_load_error_title()}
          </h2>
          <CardDescription>
            {m.project_gantt_load_error_description()}
          </CardDescription>
        </CardHeader>
        <CardContent />
        <CardFooter className="flex justify-center">
          <Button
            type="button"
            onClick={() => void overviewQuery.refetch()}
            disabled={overviewQuery.isFetching}
          >
            {overviewQuery.isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{m.projects_retry_button()}</span>
          </Button>
        </CardFooter>
      </Card>
    )
  }

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4 text-card-foreground">
      <CalendarOAuthFeedbackBanner
        feedback={calendarFeedback}
        onDismiss={() => onDismissCalendarFeedback?.()}
      />

      {/* Toolbar: Sprint filter + Period navigation + View range switcher + Calendar sync */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={selectValue}
            onValueChange={(nextValue) => {
              if (typeof nextValue === "string") {
                onSprintFilterChange(selectValueToGanttSprintFilter(nextValue))
              }
            }}
          >
            <SelectTrigger
              aria-label={m.project_gantt_sprint_filter_aria_label()}
              className="w-[200px] bg-background"
            >
              <SelectValue
                placeholder={m.project_gantt_sprint_filter_placeholder()}
              >
                {selectedSprintLabel}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {m.project_gantt_sprint_all()}
              </SelectItem>
              {grouped.activeSprints.map((sprint) => (
                <SelectItem key={sprint.id} value={String(sprint.id)}>
                  {sprint.name}
                </SelectItem>
              ))}
              <SelectItem value="unassigned">
                {m.project_gantt_sprint_unassigned()}
              </SelectItem>
            </SelectContent>
          </Select>

          <div
            role="group"
            aria-label={m.project_gantt_nav_aria_label()}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-background p-1"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={m.project_gantt_nav_prev()}
              onClick={() => onNavigateRange("prev")}
              className="h-7 w-7"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isAtToday}
              onClick={onResetToToday}
              className="h-7 px-2.5 text-sm font-medium"
            >
              {m.project_gantt_nav_today()}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={m.project_gantt_nav_next()}
              onClick={() => onNavigateRange("next")}
              className="h-7 w-7"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          <span
            data-slot="gantt-period-label"
            className="text-sm font-medium text-muted-foreground"
          >
            {visiblePeriodLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={m.project_gantt_range_aria_label()}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-background p-1"
          >
            {GANTT_VIEW_RANGES.map((range) => {
              const isActive = viewRange === range
              return (
                <Button
                  key={range}
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-pressed={isActive}
                  onClick={() => onViewRangeChange(range)}
                  className={cn(
                    "h-7 px-3 text-sm font-medium",
                    isActive
                      ? "bg-secondary text-foreground hover:bg-secondary"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {getRangeLabel(range)}
                </Button>
              )
            })}
          </div>

          <ProjectCalendarSyncControl
            organizationId={organizationId}
            projectId={projectId}
          />
        </div>
      </div>

      <ProjectGanttChart
        organizationId={organizationId}
        projectId={projectId}
        groups={grouped.groups}
        statuses={snapshot.statuses}
        timeline={timeline}
        nowMs={effectiveNowMs}
      />
    </div>
  )
}
