import { describe, expect, it } from "vitest"
import { createCreateSprintSchema } from "./create-sprint.schema"

describe("create-sprint schema", () => {
  const fixedNow = new Date("2026-12-07T10:00:00.000Z")

  it("accepts a valid future sprint with end date after start date", () => {
    const schema = createCreateSprintSchema(() => fixedNow)
    const parsed = schema.safeParse({
      name: "  Sprint 12  ",
      goal: "Ship Kanban board",
      startDate: "2026-12-10T09:00",
      endDate: "2026-12-20T17:00",
    })

    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.name).toBe("Sprint 12")
      expect(parsed.data.goal).toBe("Ship Kanban board")
    }
  })

  it("rejects empty name, past start date, and end date not after start date", () => {
    const schema = createCreateSprintSchema(() => fixedNow)

    expect(
      schema.safeParse({
        name: " ",
        goal: "",
        startDate: "2026-12-10T09:00",
        endDate: "2026-12-20T17:00",
      }).success
    ).toBe(false)

    const pastStart = schema.safeParse({
      name: "Sprint 1",
      goal: "",
      startDate: "2025-01-01T09:00",
      endDate: "2026-12-20T17:00",
    })
    expect(pastStart.success).toBe(false)

    const invalidRange = schema.safeParse({
      name: "Sprint 1",
      goal: "",
      startDate: "2026-12-20T09:00",
      endDate: "2026-12-20T09:00",
    })
    expect(invalidRange.success).toBe(false)
  })
})
