import * as React from "react"
import { Link } from "@tanstack/react-router"
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  List,
  Loader2,
  RefreshCw,
} from "lucide-react"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  FormattedDateTime,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui"
import type { ProjectIssuePriority } from "../../domain/models/project"
import {
  calculateProjectOverviewMetrics,
  formatTrackedDuration,
} from "../../domain/services/project-overview"
import { useProjectOverviewQuery } from "../hooks/use-projects"

export interface ProjectOverviewViewProps {
  readonly organizationId: number
  readonly projectId: number
  readonly nowMs?: number
}

function formatPriorityLabel(priority: ProjectIssuePriority): string {
  switch (priority) {
    case "critical":
      return m.project_overview_priority_critical()
    case "high":
      return m.project_overview_priority_high()
    case "low":
      return m.project_overview_priority_low()
    case "medium":
    default:
      return m.project_overview_priority_medium()
  }
}

function ProjectOverviewLoadingSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((slot) => (
          <div
            key={slot}
            className="h-28 animate-pulse rounded-xl border bg-card/60 p-6"
          />
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <div className="h-44 animate-pulse rounded-xl border bg-card/60 p-6 lg:col-span-4" />
        <div className="h-44 animate-pulse rounded-xl border bg-card/60 p-6 lg:col-span-3" />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="h-56 animate-pulse rounded-xl border bg-card/60 p-6" />
        <div className="h-56 animate-pulse rounded-xl border bg-card/60 p-6" />
      </div>
    </div>
  )
}

export function ProjectOverviewView({
  organizationId,
  projectId,
  nowMs,
}: ProjectOverviewViewProps) {
  const [mountTime] = React.useState(() => Date.now())
  const overviewQuery = useProjectOverviewQuery(projectId)

  const metrics = React.useMemo(() => {
    const snapshot = overviewQuery.data ?? { issues: [], statuses: [] }
    return calculateProjectOverviewMetrics(snapshot, nowMs ?? mountTime)
  }, [overviewQuery.data, nowMs, mountTime])

  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
      <PageHeader
        title={m.project_overview_title()}
        description={m.project_overview_description()}
      />

      {overviewQuery.isLoading ? (
        <ProjectOverviewLoadingSkeleton />
      ) : overviewQuery.isError ? (
        <Card className="mx-auto max-w-lg text-center" role="alert">
          <CardHeader>
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold tracking-tight">
              {m.project_overview_load_error_title()}
            </h2>
            <CardDescription>
              {m.project_overview_load_error_description()}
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
      ) : (
        <div className="space-y-6">
          {/* Top Row: KPI Metrics */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {m.project_overview_metric_total_tasks()}
                </CardTitle>
                <List
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics.totalTasks}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {m.project_overview_metric_completed()}
                </CardTitle>
                <CheckCircle2
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {metrics.completedTasks}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    {`(${metrics.completionPercentage}%)`}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {m.project_overview_metric_in_progress()}
                </CardTitle>
                <Clock
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {metrics.inProgressTasks}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-destructive">
                  {m.project_overview_metric_overdue()}
                </CardTitle>
                <AlertCircle
                  className="h-4 w-4 text-destructive"
                  aria-hidden="true"
                />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">
                  {metrics.overdueTasks}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Middle Row: Progress & Status */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
            <Card className="lg:col-span-4">
              <CardHeader>
                <CardTitle>{m.project_overview_progress_title()}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div
                    role="progressbar"
                    aria-valuenow={metrics.timeProgressPercentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={m.project_overview_progress_title()}
                    className="relative h-12 w-full overflow-hidden rounded-lg bg-secondary"
                  >
                    {metrics.timeProgressPercentage > 0 && (
                      <div
                        data-slot="progress-indicator"
                        className={cn(
                          "flex h-full items-center justify-end bg-primary font-bold text-primary-foreground transition-all duration-500",
                          metrics.timeProgressPercentage > 5 && "px-3"
                        )}
                        style={{
                          width: `${Math.min(metrics.timeProgressPercentage, 100)}%`,
                        }}
                      >
                        {metrics.timeProgressPercentage > 5 &&
                          `${metrics.timeProgressPercentage}%`}
                      </div>
                    )}
                    {metrics.timeProgressPercentage <= 5 && (
                      <div className="absolute inset-0 flex items-center justify-center font-bold">
                        {`${metrics.timeProgressPercentage}%`}
                      </div>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {m.project_overview_progress_time_summary({
                      logged: formatTrackedDuration(metrics.totalLoggedMinutes),
                      estimated: formatTrackedDuration(
                        metrics.totalEstimatedMinutes
                      ),
                    })}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>{m.project_overview_statuses_title()}</CardTitle>
              </CardHeader>
              <CardContent>
                {metrics.statusCounts.length > 0 ? (
                  <div className="space-y-2">
                    {metrics.statusCounts.map(({ status, count }) => (
                      <div
                        key={status}
                        className="flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2">
                          <div className="h-3 w-3 rounded-full bg-primary" />
                          <span className="text-sm uppercase">{status}</span>
                        </div>
                        <span className="font-bold">{count}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {m.project_overview_statuses_empty()}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Bottom Row: Deadlines & High Priority */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{m.project_overview_deadlines_title()}</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        {m.project_overview_deadlines_col_key()}
                      </TableHead>
                      <TableHead>
                        {m.project_overview_deadlines_col_task()}
                      </TableHead>
                      <TableHead>
                        {m.project_overview_deadlines_col_due()}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {metrics.upcomingDeadlines.map((issue) => (
                      <TableRow key={issue.id}>
                        <TableCell className="font-medium">
                          <Link
                            to="/organizations/$organizationId/projects/$projectId/issues/$issueId"
                            params={{
                              organizationId: String(organizationId),
                              projectId: String(projectId),
                              issueId: String(issue.id),
                            }}
                            className="underline-offset-2 hover:underline"
                          >
                            {issue.key}
                          </Link>
                        </TableCell>
                        <TableCell>{issue.title}</TableCell>
                        <TableCell>
                          <FormattedDateTime
                            value={issue.endDate}
                            fallback="-"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                    {metrics.upcomingDeadlines.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={3}
                          className="text-center text-muted-foreground"
                        >
                          {m.project_overview_deadlines_empty()}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  {m.project_overview_high_priority_title()}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {metrics.highPriorityTasks.length > 0 ? (
                  <div className="space-y-4">
                    {metrics.highPriorityTasks.map((issue) => (
                      <div
                        key={issue.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <Link
                          to="/organizations/$organizationId/projects/$projectId/issues/$issueId"
                          params={{
                            organizationId: String(organizationId),
                            projectId: String(projectId),
                            issueId: String(issue.id),
                          }}
                          className="truncate text-sm font-medium underline-offset-2 hover:underline"
                        >
                          {issue.title}
                        </Link>
                        <Badge variant="destructive">
                          {formatPriorityLabel(issue.priority)}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-sm text-muted-foreground">
                    {m.project_overview_high_priority_empty()}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
