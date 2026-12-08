import { describe, expect, it } from "vitest"
import { createIssueSchema } from "./create-issue.schema"

describe("create-issue schema", () => {
  it("accepts valid issue creation input with required and optional fields", () => {
    const parsed = createIssueSchema.safeParse({
      title: "  Implement issue creation  ",
      typeId: "2",
      statusId: "1",
      priority: "high",
      description: "  Add modal and form  ",
      parentIssueIri: "/core-api/issues/10",
      relatedIssueIris: ["/core-api/issues/11", "/core-api/issues/12"],
    })

    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.title).toBe("Implement issue creation")
      expect(parsed.data.typeId).toBe("2")
      expect(parsed.data.statusId).toBe("1")
      expect(parsed.data.priority).toBe("high")
      expect(parsed.data.description).toBe("  Add modal and form  ")
      expect(parsed.data.parentIssueIri).toBe("/core-api/issues/10")
      expect(parsed.data.relatedIssueIris).toEqual([
        "/core-api/issues/11",
        "/core-api/issues/12",
      ])
    }
  })

  it("accepts minimal required fields without optional description or relations", () => {
    const parsed = createIssueSchema.safeParse({
      title: "Fix bug",
      typeId: "1",
      statusId: "1",
      priority: "low",
    })

    expect(parsed.success).toBe(true)
  })

  it("rejects empty title, overly long title, missing status/type, and invalid priority", () => {
    expect(
      createIssueSchema.safeParse({
        title: "   ",
        typeId: "1",
        statusId: "1",
        priority: "medium",
      }).success
    ).toBe(false)

    expect(
      createIssueSchema.safeParse({
        title: "a".repeat(256),
        typeId: "1",
        statusId: "1",
        priority: "medium",
      }).success
    ).toBe(false)

    expect(
      createIssueSchema.safeParse({
        title: "Valid title",
        typeId: "",
        statusId: "1",
        priority: "medium",
      }).success
    ).toBe(false)

    expect(
      createIssueSchema.safeParse({
        title: "Valid title",
        typeId: "1",
        statusId: "",
        priority: "medium",
      }).success
    ).toBe(false)

    expect(
      createIssueSchema.safeParse({
        title: "Valid title",
        typeId: "1",
        statusId: "1",
        priority: "urgent",
      }).success
    ).toBe(false)
  })
})
