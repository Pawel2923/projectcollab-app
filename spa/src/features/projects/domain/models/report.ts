import type { UtcIsoString } from "@/shared/datetime"
import type { AppLocale } from "@/shared/i18n"

export const REPORT_TYPES = ["activity", "progress", "time"] as const
export type ReportType = (typeof REPORT_TYPES)[number]

export const REPORT_FORMATS = ["pdf", "csv", "xlsx"] as const
export type ReportFormat = (typeof REPORT_FORMATS)[number]

export const DEFAULT_REPORT_TYPE: ReportType = "activity"
export const DEFAULT_REPORT_FORMAT: ReportFormat = "pdf"

export interface ProjectReport {
  readonly id: number
  readonly name: string
  readonly type: ReportType
  readonly format: ReportFormat
  readonly locale: AppLocale | null
  readonly createdAt: UtcIsoString
  readonly fileUrl: string
}

export function isReportType(value: string): value is ReportType {
  return (REPORT_TYPES as readonly string[]).includes(value)
}

export function isReportFormat(value: string): value is ReportFormat {
  return (REPORT_FORMATS as readonly string[]).includes(value)
}
