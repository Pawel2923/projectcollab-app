import { describe, expect, it } from "vitest"
import {
  createOrganizationInvitationSchema,
  toCreateOrganizationInvitationOptions,
} from "./create-organization-invitation.schema"
import { joinOrganizationByCodeSchema } from "./join-organization-by-code.schema"

describe("createOrganizationInvitationSchema", () => {
  it("parses preset strings into nullable positive integers", () => {
    const parsedNeverUnlimited = createOrganizationInvitationSchema.parse({
      expiresInHours: "never",
      maxUses: "unlimited",
    })
    expect(toCreateOrganizationInvitationOptions(parsedNeverUnlimited)).toEqual(
      {
        expiresInHours: null,
        maxUses: null,
      }
    )

    const parsedBounded = createOrganizationInvitationSchema.parse({
      expiresInHours: "24",
      maxUses: "10",
    })
    expect(toCreateOrganizationInvitationOptions(parsedBounded)).toEqual({
      expiresInHours: 24,
      maxUses: 10,
    })
  })

  it("rejects unsupported expiry or maxUses options", () => {
    expect(
      createOrganizationInvitationSchema.safeParse({
        expiresInHours: "-5",
        maxUses: "unlimited",
      }).success
    ).toBe(false)
  })
})

describe("joinOrganizationByCodeSchema", () => {
  it("accepts valid invitation codes and full invite URLs", () => {
    const rawCode = joinOrganizationByCodeSchema.safeParse({
      code: "k7m4-p9q2-r8w3",
    })
    expect(rawCode.success).toBe(true)

    const fullUrl = joinOrganizationByCodeSchema.safeParse({
      code: "https://localhost/spa/organizations/join/K7M4P9Q2R8W3",
    })
    expect(fullUrl.success).toBe(true)
  })

  it("rejects empty or malformed codes containing invalid characters", () => {
    expect(
      joinOrganizationByCodeSchema.safeParse({ code: "   " }).success
    ).toBe(false)
    expect(
      joinOrganizationByCodeSchema.safeParse({ code: "bad$code!" }).success
    ).toBe(false)
  })
})
