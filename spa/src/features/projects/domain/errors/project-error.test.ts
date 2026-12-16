import { describe, expect, it } from "vitest"
import {
  createForbiddenProjectError,
  createProjectMemberAlreadyExistsError,
  createProjectNotFoundError,
  createProjectValidationError,
  createTooManyRequestsProjectError,
  createUnexpectedProjectError,
  isProjectError,
} from "./project-error"

describe("project-error", () => {
  it("creates frozen validation error with frozen violations", () => {
    const error = createProjectValidationError(
      [{ propertyPath: "name", message: "Required", code: "NOT_BLANK" }],
      "Invalid project"
    )

    expect(error).toEqual({
      kind: "validation_error",
      message: "Invalid project",
      violations: [
        { propertyPath: "name", message: "Required", code: "NOT_BLANK" },
      ],
    })
    expect(Object.isFrozen(error)).toBe(true)
    expect(Object.isFrozen(error.violations)).toBe(true)
    expect(Object.isFrozen(error.violations[0])).toBe(true)
    expect(isProjectError(error)).toBe(true)
  })

  it("creates frozen forbidden, not_found, too_many_requests, and unexpected_error instances", () => {
    const forbidden = createForbiddenProjectError("No access")
    const notFound = createProjectNotFoundError("Missing")
    const rateLimited = createTooManyRequestsProjectError("Slow down")
    const unexpected = createUnexpectedProjectError("Boom")

    for (const candidate of [forbidden, notFound, rateLimited, unexpected]) {
      expect(Object.isFrozen(candidate)).toBe(true)
      expect(isProjectError(candidate)).toBe(true)
    }

    expect(forbidden.kind).toBe("forbidden")
    expect(notFound.kind).toBe("not_found")
    expect(rateLimited.kind).toBe("too_many_requests")
    expect(unexpected.kind).toBe("unexpected_error")
  })

  it("creates frozen member_already_in_project error instance", () => {
    const error = createProjectMemberAlreadyExistsError(
      "User is already a member of this project"
    )

    expect(error).toEqual({
      kind: "member_already_in_project",
      message: "User is already a member of this project",
    })
    expect(Object.isFrozen(error)).toBe(true)
    expect(isProjectError(error)).toBe(true)
  })

  it("rejects non-project errors in isProjectError", () => {
    expect(isProjectError(null)).toBe(false)
    expect(isProjectError(undefined)).toBe(false)
    expect(isProjectError("error")).toBe(false)
    expect(isProjectError({ kind: "unknown", message: "Nope" })).toBe(false)
    expect(isProjectError({ kind: "validation_error", message: "Bad" })).toBe(
      false
    )
  })
})
