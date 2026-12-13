import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"
import { err, ok } from "@/shared/result"
import type { UtcIsoString } from "@/shared/datetime"
import {
  createForbiddenProjectError,
  createUnexpectedProjectError,
} from "../../domain/errors/project-error"
import type { ProjectReport } from "../../domain/models/report"
import type { ProjectReportGatewayPort } from "../../domain/ports/report-gateway.port"
import { projectKeys } from "../project-keys"
import {
  DeleteProjectReportUseCase,
  DownloadProjectReportUseCase,
  GenerateProjectReportUseCase,
  ListProjectReportsUseCase,
} from "./project-reports.use-cases"

function createMockGateway(
  overrides: Partial<ProjectReportGatewayPort> = {}
): ProjectReportGatewayPort {
  return {
    listProjectReports: vi.fn(),
    generateProjectReport: vi.fn(),
    downloadProjectReport: vi.fn(),
    deleteProjectReport: vi.fn(),
    ...overrides,
  }
}

const sampleReport: ProjectReport = {
  id: 42,
  name: "activity_7_20261212120000.pdf",
  type: "activity",
  format: "pdf",
  locale: "en",
  createdAt: "2026-12-12T12:00:00Z" as UtcIsoString,
  fileUrl: "activity_7_20261212120000.pdf",
}

describe("Project report use cases", () => {
  describe("ListProjectReportsUseCase", () => {
    it("rejects invalid projectId without calling gateway", async () => {
      const gateway = createMockGateway()
      const useCase = new ListProjectReportsUseCase(gateway)

      const result = await useCase.execute(0)

      expect(result.ok).toBe(false)
      expect(gateway.listProjectReports).not.toHaveBeenCalled()
    })

    it("delegates valid projectId to gateway", async () => {
      const listProjectReports = vi.fn().mockResolvedValue(ok([sampleReport]))
      const gateway = createMockGateway({ listProjectReports })
      const useCase = new ListProjectReportsUseCase(gateway)

      const result = await useCase.execute(7)

      expect(result).toEqual(ok([sampleReport]))
      expect(listProjectReports).toHaveBeenCalledWith(7)
    })
  })

  describe("GenerateProjectReportUseCase", () => {
    it("rejects when dateTo is earlier than dateFrom without calling gateway", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const useCase = new GenerateProjectReportUseCase(gateway, queryClient)

      const result = await useCase.execute({
        projectId: 7,
        type: "activity",
        format: "pdf",
        locale: "en",
        dateFrom: "2026-12-15",
        dateTo: "2026-12-10",
      })

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("validation_error")
      }
      expect(gateway.generateProjectReport).not.toHaveBeenCalled()
    })

    it("strips empty dates, delegates to gateway, and invalidates project reports query on success", async () => {
      const generateProjectReport = vi.fn().mockResolvedValue(ok(sampleReport))
      const gateway = createMockGateway({ generateProjectReport })
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      const useCase = new GenerateProjectReportUseCase(gateway, queryClient)

      const result = await useCase.execute({
        projectId: 7,
        type: "activity",
        format: "pdf",
        locale: "en",
        dateFrom: "  ",
        dateTo: "",
      })

      expect(result).toEqual(ok(sampleReport))
      expect(generateProjectReport).toHaveBeenCalledWith({
        projectId: 7,
        type: "activity",
        format: "pdf",
        locale: "en",
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: projectKeys.reports(7),
      })
    })

    it("does not invalidate cache when gateway returns an error", async () => {
      const gateway = createMockGateway({
        generateProjectReport: vi
          .fn()
          .mockResolvedValue(err(createForbiddenProjectError())),
      })
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      const useCase = new GenerateProjectReportUseCase(gateway, queryClient)

      const result = await useCase.execute({
        projectId: 7,
        type: "progress",
        format: "csv",
        locale: "pl",
      })

      expect(result.ok).toBe(false)
      expect(invalidateSpy).not.toHaveBeenCalled()
    })
  })

  describe("DownloadProjectReportUseCase", () => {
    it("rejects invalid reportId without calling gateway", async () => {
      const gateway = createMockGateway()
      const useCase = new DownloadProjectReportUseCase(gateway)

      const result = await useCase.execute(-1)

      expect(result.ok).toBe(false)
      expect(gateway.downloadProjectReport).not.toHaveBeenCalled()
    })

    it("delegates valid reportId to gateway", async () => {
      const blob = new Blob(["pdf"], { type: "application/pdf" })
      const downloadProjectReport = vi.fn().mockResolvedValue(ok(blob))
      const gateway = createMockGateway({ downloadProjectReport })
      const useCase = new DownloadProjectReportUseCase(gateway)

      const result = await useCase.execute(42)

      expect(result).toEqual(ok(blob))
      expect(downloadProjectReport).toHaveBeenCalledWith(42)
    })
  })

  describe("DeleteProjectReportUseCase", () => {
    it("deletes report and invalidates project reports cache on success", async () => {
      const deleteProjectReport = vi.fn().mockResolvedValue(ok(undefined))
      const gateway = createMockGateway({ deleteProjectReport })
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      const useCase = new DeleteProjectReportUseCase(gateway, queryClient)

      const result = await useCase.execute({ projectId: 7, reportId: 42 })

      expect(result).toEqual(ok(undefined))
      expect(deleteProjectReport).toHaveBeenCalledWith(42)
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: projectKeys.reports(7),
      })
    })

    it("does not invalidate cache when deletion fails", async () => {
      const gateway = createMockGateway({
        deleteProjectReport: vi
          .fn()
          .mockResolvedValue(err(createUnexpectedProjectError())),
      })
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      const useCase = new DeleteProjectReportUseCase(gateway, queryClient)

      const result = await useCase.execute({ projectId: 7, reportId: 42 })

      expect(result.ok).toBe(false)
      expect(invalidateSpy).not.toHaveBeenCalled()
    })
  })
})
