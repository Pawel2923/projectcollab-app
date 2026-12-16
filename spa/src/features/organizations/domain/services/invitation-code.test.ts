import { describe, expect, it } from "vitest"
import type { OrganizationInvitationPreview } from "../models/organization-invitation"
import {
  buildOrganizationInvitationUrl,
  extractAndNormalizeInvitationCode,
  formatInvitationCodeDisplay,
  isInvitationJoinable,
} from "./invitation-code"

describe("invitation-code domain service", () => {
  it("extracts and normalizes raw codes, hyphenated codes, and full invite URLs", () => {
    expect(extractAndNormalizeInvitationCode("  k7m4-p9q2-r8w3  ")).toBe(
      "K7M4P9Q2R8W3"
    )
    expect(
      extractAndNormalizeInvitationCode(
        "https://localhost/spa/organizations/join/k7m4-p9q2-r8w3"
      )
    ).toBe("K7M4P9Q2R8W3")
    expect(
      extractAndNormalizeInvitationCode(
        "https://localhost/spa/organizations/join?code=k7m4-p9q2-r8w3"
      )
    ).toBe("K7M4P9Q2R8W3")
    expect(extractAndNormalizeInvitationCode("   ")).toBe("")
  })

  it("formats 12-character normalized codes into XXXX-XXXX-XXXX groups", () => {
    expect(formatInvitationCodeDisplay("K7M4P9Q2R8W3")).toBe("K7M4-P9Q2-R8W3")
    expect(formatInvitationCodeDisplay("SHORT")).toBe("SHORT")
  })

  it("builds full shareable invitation URLs respecting SPA base path", () => {
    expect(
      buildOrganizationInvitationUrl(
        "K7M4P9Q2R8W3",
        "https://localhost",
        "/spa/"
      )
    ).toBe("https://localhost/spa/organizations/join/K7M4P9Q2R8W3")
  })

  it("identifies whether an invitation preview can be joined", () => {
    const basePreview: OrganizationInvitationPreview = {
      code: "K7M4P9Q2R8W3",
      organizationId: 5,
      organizationName: "Acme",
      status: "valid",
      alreadyMember: false,
      isBlocked: false,
      expiresAt: null,
    }

    expect(isInvitationJoinable(basePreview)).toBe(true)
    expect(isInvitationJoinable({ ...basePreview, alreadyMember: true })).toBe(
      false
    )
    expect(isInvitationJoinable({ ...basePreview, isBlocked: true })).toBe(
      false
    )
    expect(isInvitationJoinable({ ...basePreview, status: "expired" })).toBe(
      false
    )
    expect(isInvitationJoinable({ ...basePreview, status: "revoked" })).toBe(
      false
    )
    expect(
      isInvitationJoinable({ ...basePreview, status: "max_uses_reached" })
    ).toBe(false)
  })
})
