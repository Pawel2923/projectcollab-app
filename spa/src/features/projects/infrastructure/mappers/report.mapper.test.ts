import { describe, expect, it } from "vitest"
import { ReportMapper } from "./report.mapper"

describe("ReportMapper", () => {
  it("maps a report DTO with known type, format, and locale", () => {
    const report = ReportMapper.toReport({
      "@id": "/core-api/reports/10",
      "@type": "Report",
      id: 10,
      name: "progress_3_20261212.xlsx",
      type: "progress",
      format: "xlsx",
      locale: "en",
      createdAt: "2026-12-12T10:15:00Z",
      fileUrl: "progress_3_20261212.xlsx",
    })

    expect(report).toEqual({
      id: 10,
      name: "progress_3_20261212.xlsx",
      type: "progress",
      format: "xlsx",
      locale: "en",
      createdAt: "2026-12-12T10:15:00Z",
      fileUrl: "progress_3_20261212.xlsx",
    })
  })

  it("normalizes unknown locale to null and falls back for unknown type/format", () => {
    const report = ReportMapper.toReport({
      id: 11,
      name: "legacy.bin",
      type: "unknown",
      format: "bin",
      locale: "fr",
      createdAt: "2026-12-10T08:00:00Z",
      fileUrl: "/reports/legacy.bin",
    })

    expect(report.type).toBe("activity")
    expect(report.format).toBe("pdf")
    expect(report.locale).toBeNull()
  })

  it("maps Hydra collection and sorts reports newest-first by createdAt", () => {
    const reports = ReportMapper.toReports({
      "hydra:member": [
        {
          id: 1,
          name: "older.pdf",
          type: "activity",
          format: "pdf",
          locale: "pl",
          createdAt: "2026-12-01T10:00:00Z",
          fileUrl: "older.pdf",
        },
        {
          id: 2,
          name: "newer.csv",
          type: "time",
          format: "csv",
          locale: "en",
          createdAt: "2026-12-12T10:00:00Z",
          fileUrl: "newer.csv",
        },
      ],
    })

    expect(reports.map((r) => r.id)).toEqual([2, 1])
  })
})
