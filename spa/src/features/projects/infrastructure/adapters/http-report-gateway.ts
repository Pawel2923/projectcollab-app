import {
  apiClient as defaultApiClient,
  apiFetch as defaultApiFetch,
  apiFetchBlob as defaultApiFetchBlob,
  isApiError,
} from "@/shared/api"
import { err, ok, type Result } from "@/shared/result"
import {
  createForbiddenProjectError,
  createProjectNotFoundError,
  createProjectValidationError,
  createTooManyRequestsProjectError,
  createUnexpectedProjectError,
  type ProjectError,
} from "../../domain/errors/project-error"
import type { ProjectReport } from "../../domain/models/report"
import type {
  GenerateProjectReportCommand,
  ProjectReportGatewayPort,
} from "../../domain/ports/report-gateway.port"
import type { ApiHydraCollectionDto } from "../dto/project-api.dto"
import type { ApiProjectReportDto } from "../dto/report-api.dto"
import { ReportMapper } from "../mappers/report.mapper"

interface HttpProjectReportGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
  readonly apiFetch?: typeof defaultApiFetch
  readonly apiFetchBlob?: typeof defaultApiFetchBlob
}

function mapReportApiError(
  error: unknown,
  fallbackMessage: string
): ProjectError {
  if (isApiError(error)) {
    if (error.status === 403) {
      return createForbiddenProjectError(error.message)
    }
    if (error.status === 404) {
      return createProjectNotFoundError(error.message)
    }
    if (error.status === 422) {
      return createProjectValidationError(error.violations, error.message)
    }
    if (error.status === 429) {
      return createTooManyRequestsProjectError(error.message)
    }
    return createUnexpectedProjectError(error.message)
  }

  if (error instanceof Error) {
    return createUnexpectedProjectError(error.message)
  }

  return createUnexpectedProjectError(fallbackMessage)
}

export class HttpProjectReportGateway implements ProjectReportGatewayPort {
  private readonly client: typeof defaultApiClient
  private readonly fetcher: typeof defaultApiFetch
  private readonly blobFetcher: typeof defaultApiFetchBlob

  constructor(dependencies: HttpProjectReportGatewayDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
    this.fetcher = dependencies.apiFetch ?? defaultApiFetch
    this.blobFetcher = dependencies.apiFetchBlob ?? defaultApiFetchBlob
  }

  public async listProjectReports(
    projectId: number
  ): Promise<Result<readonly ProjectReport[], ProjectError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiProjectReportDto>
      >(`/core-api/projects/${projectId}/reports`)
      return ok(ReportMapper.toReports(response))
    } catch (error: unknown) {
      return err(mapReportApiError(error, "Failed to load project reports"))
    }
  }

  public async generateProjectReport(
    command: GenerateProjectReportCommand
  ): Promise<Result<ProjectReport, ProjectError>> {
    try {
      const response = await this.fetcher<ApiProjectReportDto>(
        "/core-api/reports/generate",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/ld+json",
          },
          body: {
            projectId: command.projectId,
            type: command.type,
            format: command.format,
            ...(command.locale !== undefined ? { locale: command.locale } : {}),
            ...(command.dateFrom !== undefined
              ? { dateFrom: command.dateFrom }
              : {}),
            ...(command.dateTo !== undefined ? { dateTo: command.dateTo } : {}),
          },
        }
      )
      return ok(ReportMapper.toReport(response))
    } catch (error: unknown) {
      return err(mapReportApiError(error, "Failed to generate report"))
    }
  }

  public async downloadProjectReport(
    reportId: number
  ): Promise<Result<Blob, ProjectError>> {
    try {
      const blob = await this.blobFetcher(
        `/core-api/reports/${reportId}/download`
      )
      return ok(blob)
    } catch (error: unknown) {
      return err(mapReportApiError(error, "Failed to download report"))
    }
  }

  public async deleteProjectReport(
    reportId: number
  ): Promise<Result<void, ProjectError>> {
    try {
      await this.client.delete<void>(`/core-api/reports/${reportId}`)
      return ok(undefined)
    } catch (error: unknown) {
      return err(mapReportApiError(error, "Failed to delete report"))
    }
  }
}

export const projectReportGateway = new HttpProjectReportGateway()
