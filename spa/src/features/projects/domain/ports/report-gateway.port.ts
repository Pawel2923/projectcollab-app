import type { AppLocale } from "@/shared/i18n"
import type { Result } from "@/shared/result"
import type { ProjectError } from "../errors/project-error"
import type { ProjectReport, ReportFormat, ReportType } from "../models/report"

export interface GenerateProjectReportCommand {
  readonly projectId: number
  readonly type: ReportType
  readonly format: ReportFormat
  readonly locale?: AppLocale
  readonly dateFrom?: string
  readonly dateTo?: string
}

export interface ProjectReportGatewayPort {
  listProjectReports(
    projectId: number
  ): Promise<Result<readonly ProjectReport[], ProjectError>>
  generateProjectReport(
    command: GenerateProjectReportCommand
  ): Promise<Result<ProjectReport, ProjectError>>
  downloadProjectReport(reportId: number): Promise<Result<Blob, ProjectError>>
  deleteProjectReport(reportId: number): Promise<Result<void, ProjectError>>
}
