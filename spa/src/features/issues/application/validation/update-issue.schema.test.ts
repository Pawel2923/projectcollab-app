import { describe, expect, it } from "vitest"
import { NO_RESOLUTION_VALUE, updateIssueSchema } from "./update-issue.schema"

describe("updateIssueSchema", () => {
  const validPayload = {
    title: "Unified issue title",
    description: "Detailed issue description",
    statusId: "1",
    typeId: "2",
    priority: "high" as const,
    resolutionId: NO_RESOLUTION_VALUE,
    startDate: "2026-06-01T09:00",
    endDate: "2026-06-02T17:00",
    estimated: "1d 2h",
    loggedTime: "90",
    assigneeIris: ["/core-api/users/1"],
  }

  it("accepts a valid unified issue update payload", () => {
    const parsed = updateIssueSchema.safeParse(validPayload)
    expect(parsed.success).toBe(true)
  })

  it("rejects blank or overly long titles", () => {
    expect(
      updateIssueSchema.safeParse({ ...validPayload, title: "   " }).success
    ).toBe(false)
    expect(
      updateIssueSchema.safeParse({
        ...validPayload,
        title: "a".repeat(256),
      }).success
    ).toBe(false)
  })

  it("rejects invalid estimated or logged time format", () => {
    expect(
      updateIssueSchema.safeParse({
        ...validPayload,
        estimated: "not-a-time",
      }).success
    ).toBe(false)
    expect(
      updateIssueSchema.safeParse({
        ...validPayload,
        loggedTime: "invalid",
      }).success
    ).toBe(false)
  })

  it("rejects endDate earlier than startDate", () => {
    const parsed = updateIssueSchema.safeParse({
      ...validPayload,
      startDate: "2026-06-05T10:00",
      endDate: "2026-06-04T10:00",
    })
    expect(parsed.success).toBe(false)
  })
})
