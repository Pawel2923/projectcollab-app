import {
  asOptionalUtcIsoString,
  parseUtcInstant,
  type UtcIsoString,
} from "@/shared/datetime"
import { isValidLocale, type AppLocale } from "@/shared/i18n"
import {
  DEFAULT_REPORT_FORMAT,
  DEFAULT_REPORT_TYPE,
  isReportFormat,
  isReportType,
  type ProjectReport,
} from "../../domain/models/report"
import type { ApiHydraCollectionDto } from "../dto/project-api.dto"
import type { ApiProjectReportDto } from "../dto/report-api.dto"

function normalizeLocale(value: string | null | undefined): AppLocale | null {
  if (typeof value !== "string") {
    return null
  }
  const normalized = value.trim().toLowerCase()
  return isValidLocale(normalized) ? normalized : null
}

function getCreatedAtTimestamp(report: ProjectReport): number {
  return parseUtcInstant(report.createdAt)?.getTime() ?? 0
}

export const ReportMapper = {
  toReport(dto: ApiProjectReportDto): ProjectReport {
    return {
      id: dto.id,
      name: dto.name,
      type: isReportType(dto.type) ? dto.type : DEFAULT_REPORT_TYPE,
      format: isReportFormat(dto.format) ? dto.format : DEFAULT_REPORT_FORMAT,
      locale: normalizeLocale(dto.locale),
      createdAt:
        asOptionalUtcIsoString(dto.createdAt) ??
        (dto.createdAt as UtcIsoString),
      fileUrl: dto.fileUrl,
    }
  },

  toReports(
    collection: ApiHydraCollectionDto<ApiProjectReportDto>
  ): readonly ProjectReport[] {
    const members = collection.member ?? collection["hydra:member"] ?? []
    return members
      .map((item) => ReportMapper.toReport(item))
      .sort((a, b) => getCreatedAtTimestamp(b) - getCreatedAtTimestamp(a))
  },
}
