import { Link } from "@tanstack/react-router"
import { m } from "@/paraglide/messages"

export interface ProjectSummaryTabsNavProps {
  readonly organizationId: number
  readonly projectId: number
}

const TAB_BASE_CLASS =
  "inline-flex min-h-7 items-center justify-center rounded-md px-3 py-1 text-sm leading-none font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring [&>span]:cap-trim"
const TAB_ACTIVE_CLASS = "bg-background text-foreground shadow-xs"
const TAB_INACTIVE_CLASS = "text-muted-foreground hover:text-foreground"

export function ProjectSummaryTabsNav({
  organizationId,
  projectId,
}: ProjectSummaryTabsNavProps) {
  const params = {
    organizationId: String(organizationId),
    projectId: String(projectId),
  }

  return (
    <nav
      aria-label={m.project_summary_tabs_aria_label()}
      className="inline-flex h-9 w-fit max-w-full items-center justify-center gap-1 overflow-x-auto rounded-lg bg-muted p-1 text-muted-foreground"
    >
      <Link
        to="/organizations/$organizationId/projects/$projectId/summary"
        params={params}
        activeOptions={{ exact: true }}
        className={TAB_BASE_CLASS}
        activeProps={{
          className: TAB_ACTIVE_CLASS,
          "aria-current": "page",
        }}
        inactiveProps={{
          className: TAB_INACTIVE_CLASS,
        }}
      >
        <span>{m.project_summary_tab_review()}</span>
      </Link>

      <Link
        to="/organizations/$organizationId/projects/$projectId/summary/gantt"
        params={params}
        className={TAB_BASE_CLASS}
        activeProps={{
          className: TAB_ACTIVE_CLASS,
          "aria-current": "page",
        }}
        inactiveProps={{
          className: TAB_INACTIVE_CLASS,
        }}
      >
        <span>{m.project_summary_tab_gantt()}</span>
      </Link>

      <Link
        to="/organizations/$organizationId/projects/$projectId/summary/reports"
        params={params}
        className={TAB_BASE_CLASS}
        activeProps={{
          className: TAB_ACTIVE_CLASS,
          "aria-current": "page",
        }}
        inactiveProps={{
          className: TAB_INACTIVE_CLASS,
        }}
      >
        <span>{m.project_summary_tab_reports()}</span>
      </Link>
    </nav>
  )
}
