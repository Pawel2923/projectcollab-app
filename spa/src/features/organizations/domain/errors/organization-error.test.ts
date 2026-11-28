import { describe, expect, it } from "vitest"
import {
  createForbiddenOrganizationError,
  createMemberAlreadyExistsError,
  createOrganizationNotFoundError,
  createOrganizationValidationError,
  createUnexpectedOrganizationError,
  isOrganizationError,
} from "./organization-error"

describe("OrganizationError", () => {
  it("creates frozen validation error with frozen violations", () => {
    const error = createOrganizationValidationError(
      [
        {
          propertyPath: "name",
          message: "Should not be blank",
          code: "c1051bb4-d103-4f74-8988-acbcafc7fdc3",
        },
      ],
      "Invalid payload"
    )

    expect(error.kind).toBe("validation_error")
    expect(error.message).toBe("Invalid payload")
    expect(error.violations).toHaveLength(1)
    expect(Object.isFrozen(error)).toBe(true)
    expect(Object.isFrozen(error.violations)).toBe(true)
    expect(Object.isFrozen(error.violations[0])).toBe(true)
    expect(isOrganizationError(error)).toBe(true)
  })

  it("creates frozen domain errors for forbidden, not_found, member_already_exists, and unexpected_error", () => {
    const forbidden = createForbiddenOrganizationError()
    const notFound = createOrganizationNotFoundError()
    const duplicate = createMemberAlreadyExistsError()
    const unexpected = createUnexpectedOrganizationError("Network timeout")

    expect(forbidden.kind).toBe("forbidden")
    expect(notFound.kind).toBe("not_found")
    expect(duplicate.kind).toBe("member_already_exists")
    expect(unexpected.kind).toBe("unexpected_error")
    expect(unexpected.message).toBe("Network timeout")

    expect(isOrganizationError(forbidden)).toBe(true)
    expect(isOrganizationError(notFound)).toBe(true)
    expect(isOrganizationError(duplicate)).toBe(true)
    expect(isOrganizationError(unexpected)).toBe(true)
  })

  it("rejects non-organization error values in isOrganizationError", () => {
    expect(isOrganizationError(null)).toBe(false)
    expect(isOrganizationError(undefined)).toBe(false)
    expect(isOrganizationError(new Error("boom"))).toBe(false)
    expect(isOrganizationError({ kind: "unknown", message: "nope" })).toBe(
      false
    )
    expect(
      isOrganizationError({
        kind: "validation_error",
        message: "missing violations",
      })
    ).toBe(false)
  })
})
