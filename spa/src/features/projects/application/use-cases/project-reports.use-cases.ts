import type { QueryClient } from "@tanstack/react-query"
import { queryClient as defaultQueryClient } from "@/shared/api"
import { err, type Result } from "@/shared/result"
import {
  createProjectValidationError,
  type ProjectError,
} from "../../domain/errors/project-error"
import type { ProjectReport } from "../../domain/models/report"
import type {
  GenerateProjectReportCommand,
  ProjectReportGatewayPort,
} from "../../domain/ports/report-gateway.port"
import { projectReportGateway as defaultProjectReportGateway } from "../../infrastructure/adapters/http-report-gateway"
import { projectKeys } from "../project-keys"

function normalizeOptionalDate(value?: string): string | undefined {
  if (typeof value !== "string") {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export class ListProjectReportsUseCase {
  private readonly gateway: ProjectReportGatewayPort

  constructor(gateway: ProjectReportGatewayPort = defaultProjectReportGateway) {
    this.gateway = gateway
  }

  public async execute(
    projectId: number
  ): Promise<Result<readonly ProjectReport[], ProjectError>> {
    if (!Number.isInteger(projectId) || projectId <= 0) {
      return err(
        createProjectValidationError(
          [{ propertyPath: "projectId", message: "Invalid project ID" }],
          "Invalid project ID"
        )
      )
    }

    return this.gateway.listProjectReports(projectId)
  }
}

export class GenerateProjectReportUseCase {
  private readonly gateway: ProjectReportGatewayPort
  private readonly queryClientInstance: QueryClient

  constructor(
    gateway: ProjectReportGatewayPort = defaultProjectReportGateway,
    queryClientInstance: QueryClient = defaultQueryClient
  ) {
    this.gateway = gateway
    this.queryClientInstance = queryClientInstance
  }

  public async execute(
    command: GenerateProjectReportCommand
  ): Promise<Result<ProjectReport, ProjectError>> {
    if (!Number.isInteger(command.projectId) || command.projectId <= 0) {
      return err(
        createProjectValidationError(
          [{ propertyPath: "projectId", message: "Invalid project ID" }],
          "Invalid project ID"
        )
      )
    }

    const dateFrom = normalizeOptionalDate(command.dateFrom)
    const dateTo = normalizeOptionalDate(command.dateTo)

    if (dateFrom !== undefined && dateTo !== undefined && dateTo < dateFrom) {
      return err(
        createProjectValidationError(
          [
            {
              propertyPath: "dateTo",
              message: "End date must be on or after start date",
            },
          ],
          "End date must be on or after start date"
        )
      )
    }

    const normalizedCommand: GenerateProjectReportCommand = {
      projectId: command.projectId,
      type: command.type,
      format: command.format,
      ...(command.locale !== undefined ? { locale: command.locale } : {}),
      ...(dateFrom !== undefined ? { dateFrom } : {}),
      ...(dateTo !== undefined ? { dateTo } : {}),
    }

    const result = await this.gateway.generateProjectReport(normalizedCommand)
    if (result.ok) {
      await this.queryClientInstance.invalidateQueries({
        queryKey: projectKeys.reports(command.projectId),
      })
    }

    return result
  }
}

export class DownloadProjectReportUseCase {
  private readonly gateway: ProjectReportGatewayPort

  constructor(gateway: ProjectReportGatewayPort = defaultProjectReportGateway) {
    this.gateway = gateway
  }

  public async execute(reportId: number): Promise<Result<Blob, ProjectError>> {
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return err(
        createProjectValidationError(
          [{ propertyPath: "reportId", message: "Invalid report ID" }],
          "Invalid report ID"
        )
      )
    }

    return this.gateway.downloadProjectReport(reportId)
  }
}

export interface DeleteProjectReportInput {
  readonly projectId: number
  readonly reportId: number
}

export class DeleteProjectReportUseCase {
  private readonly gateway: ProjectReportGatewayPort
  private readonly queryClientInstance: QueryClient

  constructor(
    gateway: ProjectReportGatewayPort = defaultProjectReportGateway,
    queryClientInstance: QueryClient = defaultQueryClient
  ) {
    this.gateway = gateway
    this.queryClientInstance = queryClientInstance
  }

  public async execute(
    input: DeleteProjectReportInput
  ): Promise<Result<void, ProjectError>> {
    if (!Number.isInteger(input.projectId) || input.projectId <= 0) {
      return err(
        createProjectValidationError(
          [{ propertyPath: "projectId", message: "Invalid project ID" }],
          "Invalid project ID"
        )
      )
    }

    if (!Number.isInteger(input.reportId) || input.reportId <= 0) {
      return err(
        createProjectValidationError(
          [{ propertyPath: "reportId", message: "Invalid report ID" }],
          "Invalid report ID"
        )
      )
    }

    const result = await this.gateway.deleteProjectReport(input.reportId)
    if (result.ok) {
      await this.queryClientInstance.invalidateQueries({
        queryKey: projectKeys.reports(input.projectId),
      })
    }

    return result
  }
}

export const listProjectReportsUseCase = new ListProjectReportsUseCase()
export const generateProjectReportUseCase = new GenerateProjectReportUseCase()
export const downloadProjectReportUseCase = new DownloadProjectReportUseCase()
export const deleteProjectReportUseCase = new DeleteProjectReportUseCase()
