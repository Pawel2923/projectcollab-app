import { describe, expect, it, vi } from "vitest"
import { createApiError } from "@/shared/api"
import { HttpProjectReportGateway } from "./http-report-gateway"

describe("HttpProjectReportGateway", () => {
  it("lists project reports via GET /core-api/projects/{projectId}/reports", async () => {
    const get = vi.fn().mockResolvedValue({
      member: [
        {
          id: 5,
          name: "activity_9_20261212.pdf",
          type: "activity",
          format: "pdf",
          locale: "en",
          createdAt: "2026-12-12T09:00:00Z",
          fileUrl: "activity_9_20261212.pdf",
        },
      ],
    })
    const gateway = new HttpProjectReportGateway({
      apiClient: { get, delete: vi.fn() } as never,
    })

    const result = await gateway.listProjectReports(9)

    expect(get).toHaveBeenCalledWith("/core-api/projects/9/reports")
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value).toHaveLength(1)
      expect(result.value[0]?.locale).toBe("en")
    }
  })

  it("generates report via POST /core-api/reports/generate with ld+json and omits undefined dates", async () => {
    const apiFetch = vi.fn().mockResolvedValue({
      id: 6,
      name: "time_9_20261212.csv",
      type: "time",
      format: "csv",
      locale: "pl",
      createdAt: "2026-12-12T11:00:00Z",
      fileUrl: "time_9_20261212.csv",
    })
    const gateway = new HttpProjectReportGateway({
      apiFetch: apiFetch as never,
    })

    const result = await gateway.generateProjectReport({
      projectId: 9,
      type: "time",
      format: "csv",
      locale: "pl",
    })

    expect(apiFetch).toHaveBeenCalledWith("/core-api/reports/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/ld+json",
      },
      body: {
        projectId: 9,
        type: "time",
        format: "csv",
        locale: "pl",
      },
    })
    expect(result.ok).toBe(true)
  })

  it("downloads report blob via /core-api/reports/{reportId}/download", async () => {
    const blob = new Blob(["csv-content"], { type: "text/csv" })
    const apiFetchBlob = vi.fn().mockResolvedValue(blob)
    const gateway = new HttpProjectReportGateway({
      apiFetchBlob: apiFetchBlob as never,
    })

    const result = await gateway.downloadProjectReport(14)

    expect(apiFetchBlob).toHaveBeenCalledWith("/core-api/reports/14/download")
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value).toBe(blob)
    }
  })

  it("maps 403 and 422 API errors to domain ProjectError variants", async () => {
    const deleteFn = vi
      .fn()
      .mockRejectedValue(createApiError(403, { detail: "Access Denied" }))
    const apiFetch = vi.fn().mockRejectedValue(
      createApiError(422, {
        detail: "Validation failed",
        violations: [
          { propertyPath: "dateTo", message: "End date must be after start" },
        ],
      })
    )
    const gateway = new HttpProjectReportGateway({
      apiClient: { get: vi.fn(), delete: deleteFn } as never,
      apiFetch: apiFetch as never,
    })

    const deleteResult = await gateway.deleteProjectReport(14)
    expect(deleteResult.ok).toBe(false)
    if (!deleteResult.ok) {
      expect(deleteResult.error.kind).toBe("forbidden")
    }

    const genResult = await gateway.generateProjectReport({
      projectId: 9,
      type: "activity",
      format: "pdf",
      dateFrom: "2026-12-10",
      dateTo: "2026-12-01",
    })
    expect(genResult.ok).toBe(false)
    if (!genResult.ok) {
      expect(genResult.error.kind).toBe("validation_error")
    }
  })
})
