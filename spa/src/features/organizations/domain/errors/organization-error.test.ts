import { describe, expect, it } from "vitest"
import {
  createForbiddenOrganizationError,
  createInvitationExpiredError,
  createInvitationMaxUsesReachedError,
  createInvitationNotFoundError,
  createInvitationRevokedError,
  createMemberAlreadyExistsError,
  createMemberBlockedError,
  createOrganizationNotFoundError,
  createOrganizationValidationError,
  createTooManyRequestsOrganizationError,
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

  it("creates frozen domain errors including invitation lifecycle and rate-limit errors", () => {
    const forbidden = createForbiddenOrganizationError()
    const notFound = createOrganizationNotFoundError()
    const duplicate = createMemberAlreadyExistsError()
    const blocked = createMemberBlockedError()
    const inviteNotFound = createInvitationNotFoundError()
    const inviteExpired = createInvitationExpiredError()
    const inviteRevoked = createInvitationRevokedError()
    const inviteMaxUses = createInvitationMaxUsesReachedError()
    const rateLimited = createTooManyRequestsOrganizationError()
    const unexpected = createUnexpectedOrganizationError("Network timeout")

    expect(forbidden.kind).toBe("forbidden")
    expect(notFound.kind).toBe("not_found")
    expect(duplicate.kind).toBe("member_already_exists")
    expect(blocked.kind).toBe("member_blocked")
    expect(inviteNotFound.kind).toBe("invitation_not_found")
    expect(inviteExpired.kind).toBe("invitation_expired")
    expect(inviteRevoked.kind).toBe("invitation_revoked")
    expect(inviteMaxUses.kind).toBe("invitation_max_uses_reached")
    expect(rateLimited.kind).toBe("too_many_requests")
    expect(unexpected.kind).toBe("unexpected_error")
    expect(unexpected.message).toBe("Network timeout")

    for (const errItem of [
      forbidden,
      notFound,
      duplicate,
      blocked,
      inviteNotFound,
      inviteExpired,
      inviteRevoked,
      inviteMaxUses,
      rateLimited,
      unexpected,
    ]) {
      expect(Object.isFrozen(errItem)).toBe(true)
      expect(isOrganizationError(errItem)).toBe(true)
    }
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
