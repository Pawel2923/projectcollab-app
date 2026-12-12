import { describe, expect, it } from "vitest"
import { createGenerateReportSchema } from "./generate-report.schema"

describe("createGenerateReportSchema", () => {
  const schema = createGenerateReportSchema()

  it("accepts valid defaults with empty date range", () => {
    const result = schema.safeParse({
      type: "activity",
      format: "pdf",
      locale: "en",
      dateFrom: "",
      dateTo: "",
    })

    expect(result.success).toBe(true)
  })

  it("accepts valid date range when dateTo is on or after dateFrom", () => {
    expect(
      schema.safeParse({
        type: "progress",
        format: "csv",
        locale: "pl",
        dateFrom: "2026-11-01",
        dateTo: "2026-11-01",
      }).success
    ).toBe(true)

    expect(
      schema.safeParse({
        type: "time",
        format: "xlsx",
        locale: "en",
        dateFrom: "2026-11-01",
        dateTo: "2026-11-30",
      }).success
    ).toBe(true)
  })

  it("rejects when dateTo is earlier than dateFrom", () => {
    const result = schema.safeParse({
      type: "activity",
      format: "pdf",
      locale: "en",
      dateFrom: "2026-11-30",
      dateTo: "2026-11-01",
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["dateTo"])
    }
  })

  it("rejects invalid date format, report type, format, and locale", () => {
    expect(
      schema.safeParse({
        type: "unknown",
        format: "pdf",
        locale: "en",
        dateFrom: "",
        dateTo: "",
      }).success
    ).toBe(false)

    expect(
      schema.safeParse({
        type: "activity",
        format: "docx",
        locale: "en",
        dateFrom: "",
        dateTo: "",
      }).success
    ).toBe(false)

    expect(
      schema.safeParse({
        type: "activity",
        format: "pdf",
        locale: "de",
        dateFrom: "",
        dateTo: "",
      }).success
    ).toBe(false)

    expect(
      schema.safeParse({
        type: "activity",
        format: "pdf",
        locale: "en",
        dateFrom: "11/01/2026",
        dateTo: "",
      }).success
    ).toBe(false)
  })
})
