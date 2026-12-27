import {
  AlertTriangle,
  Download,
  FileText,
  Loader2Icon,
  RefreshCw,
  Trash2,
} from "lucide-react"
import { m } from "@/paraglide/messages"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui"
import type { ProjectReport, ReportType } from "../../domain/models/report"

export interface ProjectReportsTableProps {
  readonly reports: readonly ProjectReport[]
  readonly isLoading: boolean
  readonly isError: boolean
  readonly canManageReports?: boolean
  readonly downloadingReportId: number | null
  readonly downloadErrorMessage: string | null
  readonly onRetry: () => void
  readonly onDownload: (report: ProjectReport) => void
  readonly onDeleteRequest: (report: ProjectReport) => void
}

function getReportTypeShortLabel(type: ReportType): string {
  switch (type) {
    case "progress":
      return m.project_reports_type_short_progress()
    case "time":
      return m.project_reports_type_short_time()
    case "activity":
    default:
      return m.project_reports_type_short_activity()
  }
}

export function ProjectReportsTable({
  reports,
  isLoading,
  isError,
  canManageReports = true,
  downloadingReportId,
  downloadErrorMessage,
  onRetry,
  onDownload,
  onDeleteRequest,
}: ProjectReportsTableProps) {
  if (isError) {
    return (
      <Card className="h-full text-center" role="alert">
        <CardHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <CardTitle>{m.project_reports_load_error_title()}</CardTitle>
          <CardDescription>
            {m.project_reports_load_error_description()}
          </CardDescription>
        </CardHeader>
        <CardContent />
        <CardFooter className="flex justify-center">
          <Button type="button" onClick={onRetry}>
            <RefreshCw className="size-4" aria-hidden="true" />
            <span>{m.project_reports_load_retry()}</span>
          </Button>
        </CardFooter>
      </Card>
    )
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{m.project_reports_history_title()}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {downloadErrorMessage && (
          <div
            role="alert"
            className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
          >
            {downloadErrorMessage}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3" aria-busy="true">
            {[1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-11 animate-pulse rounded-md bg-muted/60"
              />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            {m.project_reports_empty()}
          </div>
        ) : (
          <div className="overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{m.project_reports_col_name()}</TableHead>
                  <TableHead>{m.project_reports_col_type()}</TableHead>
                  <TableHead>{m.project_reports_col_format()}</TableHead>
                  <TableHead>{m.project_reports_col_created_at()}</TableHead>
                  <TableHead className="text-right">
                    {m.project_reports_col_actions()}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map((report) => {
                  const isDownloading = downloadingReportId === report.id
                  return (
                    <TableRow key={report.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <FileText
                            className="size-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="truncate">{report.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {getReportTypeShortLabel(report.type)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="secondary" className="uppercase">
                            {report.format}
                          </Badge>
                          {report.locale && (
                            <Badge variant="outline" className="uppercase">
                              {report.locale}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <FormattedDateTime
                          value={report.createdAt}
                          preset="dateTime"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            disabled={isDownloading}
                            aria-label={m.project_reports_download_aria({
                              name: report.name,
                            })}
                            onClick={() => onDownload(report)}
                          >
                            {isDownloading ? (
                              <Loader2Icon
                                className="size-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Download className="size-4" aria-hidden="true" />
                            )}
                          </Button>
                          {canManageReports && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8 text-destructive hover:text-destructive"
                              aria-label={m.project_reports_delete_aria({
                                name: report.name,
                              })}
                              onClick={() => onDeleteRequest(report)}
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
