import { describe, expect, it } from "vitest"
import {
  issueStatusNameSchema,
  issueTypeNameSchema,
} from "./issue-metadata-item.schema"

describe("issue-metadata-item schemas", () => {
  it("accepts valid trimmed status and type names", () => {
    expect(issueStatusNameSchema.safeParse({ value: "  In Review  " })).toEqual(
      {
        success: true,
        data: { value: "In Review" },
      }
    )
    expect(issueTypeNameSchema.safeParse({ value: "Bug" })).toEqual({
      success: true,
      data: { value: "Bug" },
    })
  })

  it("rejects empty or overly long status and type names", () => {
    expect(issueStatusNameSchema.safeParse({ value: "   " }).success).toBe(
      false
    )
    expect(
      issueStatusNameSchema.safeParse({ value: "a".repeat(256) }).success
    ).toBe(false)
    expect(issueTypeNameSchema.safeParse({ value: "" }).success).toBe(false)
    expect(
      issueTypeNameSchema.safeParse({ value: "b".repeat(256) }).success
    ).toBe(false)
  })
})
