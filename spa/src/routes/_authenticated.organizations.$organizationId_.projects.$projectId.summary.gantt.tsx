import { createFileRoute } from "@tanstack/react-router"
import { parseCalendarOAuthFeedback } from "@/features/calendar-sync"
import { parseOrganizationId } from "@/features/organizations"
import {
  ProjectDetailErrorState,
  ProjectGanttView,
  formatUtcDateParam,
  parseGanttAnchorDate,
  parseGanttSprintFilter,
  parseGanttViewRange,
  parseProjectId,
  serializeGanttAnchorDate,
  serializeGanttSprintFilter,
  serializeGanttViewRange,
  shiftGanttAnchorDate,
  type GanttNavigationDirection,
  type GanttSprintFilter,
  type GanttViewRange,
} from "@/features/projects"

interface ProjectGanttSearchParams {
  sprint?: string
  range?: GanttViewRange
  date?: string
  calendarConnected?: string
  calendarError?: string
}

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId_/projects/$projectId/summary/gantt"
)({
  validateSearch: (
    search: Record<string, unknown>
  ): ProjectGanttSearchParams => {
    const sprint = serializeGanttSprintFilter(
      parseGanttSprintFilter(search.sprint)
    )
    const range = serializeGanttViewRange(parseGanttViewRange(search.range))
    const date = parseGanttAnchorDate(search.date)
    const calendarConnected =
      typeof search.calendarConnected === "string" &&
      search.calendarConnected.trim() !== ""
        ? search.calendarConnected.trim()
        : undefined
    const calendarError =
      typeof search.calendarError === "string" &&
      search.calendarError.trim() !== ""
        ? search.calendarError.trim()
        : undefined

    return {
      ...(sprint !== undefined ? { sprint } : {}),
      ...(range !== undefined ? { range } : {}),
      ...(date !== null ? { date } : {}),
      ...(calendarConnected !== undefined ? { calendarConnected } : {}),
      ...(calendarError !== undefined ? { calendarError } : {}),
    }
  },
  component: ProjectSummaryGanttRoute,
})

function ProjectSummaryGanttRoute() {
  const { organizationId, projectId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  const parsedOrgId = parseOrganizationId(organizationId)
  const parsedProjectId = parseProjectId(projectId)

  if (parsedOrgId === null || parsedProjectId === null) {
    return (
      <ProjectDetailErrorState organizationId={parsedOrgId} kind="not_found" />
    )
  }

  const sprintFilter = parseGanttSprintFilter(search.sprint)
  const viewRange = parseGanttViewRange(search.range)
  const anchorDate = parseGanttAnchorDate(search.date)
  const calendarFeedback = parseCalendarOAuthFeedback({
    calendarConnected: search.calendarConnected,
    calendarError: search.calendarError,
  })

  const handleSprintFilterChange = (nextFilter: GanttSprintFilter) => {
    const nextSprint = serializeGanttSprintFilter(nextFilter)
    void navigate({
      search: (prev) => ({
        ...(prev.range !== undefined ? { range: prev.range } : {}),
        ...(prev.date !== undefined ? { date: prev.date } : {}),
        ...(nextSprint !== undefined ? { sprint: nextSprint } : {}),
      }),
      replace: true,
    })
  }

  const handleViewRangeChange = (nextRange: GanttViewRange) => {
    const serializedRange = serializeGanttViewRange(nextRange)
    void navigate({
      search: (prev) => ({
        ...(prev.sprint !== undefined ? { sprint: prev.sprint } : {}),
        ...(prev.date !== undefined ? { date: prev.date } : {}),
        ...(serializedRange !== undefined ? { range: serializedRange } : {}),
      }),
      replace: true,
    })
  }

  const handleNavigateRange = (direction: GanttNavigationDirection) => {
    const todayDate = formatUtcDateParam(Date.now())
    const currentAnchor = anchorDate ?? todayDate
    const shiftedDate = shiftGanttAnchorDate(
      currentAnchor,
      viewRange,
      direction
    )
    const nextDate = serializeGanttAnchorDate(shiftedDate, todayDate)

    void navigate({
      search: (prev) => ({
        ...(prev.sprint !== undefined ? { sprint: prev.sprint } : {}),
        ...(prev.range !== undefined ? { range: prev.range } : {}),
        ...(nextDate !== undefined ? { date: nextDate } : {}),
      }),
      replace: true,
    })
  }

  const handleResetToToday = () => {
    void navigate({
      search: (prev) => ({
        ...(prev.sprint !== undefined ? { sprint: prev.sprint } : {}),
        ...(prev.range !== undefined ? { range: prev.range } : {}),
      }),
      replace: true,
    })
  }

  const handleDismissCalendarFeedback = () => {
    void navigate({
      search: (prev) => ({
        ...(prev.sprint !== undefined ? { sprint: prev.sprint } : {}),
        ...(prev.range !== undefined ? { range: prev.range } : {}),
        ...(prev.date !== undefined ? { date: prev.date } : {}),
      }),
      replace: true,
    })
  }

  return (
    <ProjectGanttView
      organizationId={parsedOrgId}
      projectId={parsedProjectId}
      sprintFilter={sprintFilter}
      viewRange={viewRange}
      anchorDate={anchorDate}
      calendarFeedback={calendarFeedback}
      onSprintFilterChange={handleSprintFilterChange}
      onViewRangeChange={handleViewRangeChange}
      onNavigateRange={handleNavigateRange}
      onResetToToday={handleResetToToday}
      onDismissCalendarFeedback={handleDismissCalendarFeedback}
    />
  )
}
