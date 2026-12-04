import { describe, expect, it } from "vitest"
import {
  createChatNotFoundError,
  createChatValidationError,
  createForbiddenChatError,
  createTooManyRequestsChatError,
  createUnexpectedChatError,
  isChatError,
} from "./chat-error"

describe("chat-error", () => {
  it("creates frozen domain error instances for every kind", () => {
    const validation = createChatValidationError(
      [{ propertyPath: "content", message: "Required", code: "NOT_BLANK" }],
      "Validation failed"
    )
    const forbidden = createForbiddenChatError("Forbidden")
    const notFound = createChatNotFoundError("Not found")
    const rateLimited = createTooManyRequestsChatError("Slow down")
    const unexpected = createUnexpectedChatError("Boom")

    expect(Object.isFrozen(validation)).toBe(true)
    expect(Object.isFrozen(validation.violations)).toBe(true)
    expect(Object.isFrozen(validation.violations[0])).toBe(true)
    expect(validation).toEqual({
      kind: "validation_error",
      message: "Validation failed",
      violations: [
        { propertyPath: "content", message: "Required", code: "NOT_BLANK" },
      ],
    })
    expect(forbidden).toEqual({ kind: "forbidden", message: "Forbidden" })
    expect(notFound).toEqual({ kind: "not_found", message: "Not found" })
    expect(rateLimited).toEqual({
      kind: "too_many_requests",
      message: "Slow down",
    })
    expect(unexpected).toEqual({ kind: "unexpected_error", message: "Boom" })
  })

  it("identifies valid ChatError values and rejects invalid shapes", () => {
    expect(isChatError(createChatNotFoundError())).toBe(true)
    expect(isChatError(createChatValidationError([]))).toBe(true)
    expect(isChatError({ kind: "validation_error", message: "No list" })).toBe(
      false
    )
    expect(isChatError({ kind: "unknown_kind", message: "Nope" })).toBe(false)
    expect(isChatError(null)).toBe(false)
    expect(isChatError("error")).toBe(false)
  })
})
