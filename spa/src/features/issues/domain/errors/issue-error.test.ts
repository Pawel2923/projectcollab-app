import { describe, expect, it } from "vitest"
import {
  createConflictIssueError,
  createForbiddenIssueError,
  createIssueNotFoundError,
  createIssueValidationError,
  createTooManyRequestsIssueError,
  createUnexpectedIssueError,
  isIssueError,
} from "./issue-error"

describe("issue-error", () => {
  it("creates typed domain errors for each failure kind", () => {
    const forbidden = createForbiddenIssueError("Access denied")
    const notFound = createIssueNotFoundError("Missing")
    const conflict = createConflictIssueError("In use")
    const tooMany = createTooManyRequestsIssueError("Slow down")
    const unexpected = createUnexpectedIssueError("Boom")
    const validation = createIssueValidationError(
      [{ propertyPath: "value", message: "Required" }],
      "Validation failed"
    )

    expect(forbidden).toEqual({
      kind: "forbidden",
      message: "Access denied",
    })
    expect(notFound).toEqual({
      kind: "not_found",
      message: "Missing",
    })
    expect(conflict).toEqual({
      kind: "conflict",
      message: "In use",
    })
    expect(tooMany).toEqual({
      kind: "too_many_requests",
      message: "Slow down",
    })
    expect(unexpected).toEqual({
      kind: "unexpected",
      message: "Boom",
    })
    expect(validation).toEqual({
      kind: "validation",
      message: "Validation failed",
      violations: [{ propertyPath: "value", message: "Required" }],
    })
  })

  it("identifies IssueError objects accurately with isIssueError", () => {
    expect(isIssueError(createForbiddenIssueError("Nope"))).toBe(true)
    expect(isIssueError(createConflictIssueError("Conflict"))).toBe(true)
    expect(isIssueError(new Error("Plain error"))).toBe(false)
    expect(isIssueError(null)).toBe(false)
    expect(isIssueError({ kind: "unknown_kind", message: "x" })).toBe(false)
  })
})
