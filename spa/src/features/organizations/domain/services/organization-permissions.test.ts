import { describe, expect, it } from "vitest"
import type { OrganizationMember } from "../models/organization"
import {
  canManageOrganization,
  hasOrganizationPermission,
  resolveCurrentUserOrganizationRole,
} from "./organization-permissions"

const buildMember = (
  overrides: Partial<OrganizationMember> = {}
): OrganizationMember => ({
  id: 1,
  organizationId: 10,
  member: {
    id: 42,
    email: "user@example.com",
    username: "User",
  },
  role: "MEMBER",
  isBlocked: false,
  joinedAt: "2026-01-01T00:00:00Z",
  ...overrides,
})

describe("hasOrganizationPermission", () => {
  it("grants CREATOR all organization role permissions", () => {
    expect(hasOrganizationPermission("CREATOR", "CREATOR")).toBe(true)
    expect(hasOrganizationPermission("CREATOR", "ADMIN")).toBe(true)
    expect(hasOrganizationPermission("CREATOR", "MEMBER")).toBe(true)
  })

  it("grants ADMIN ADMIN and MEMBER permissions, but not CREATOR", () => {
    expect(hasOrganizationPermission("ADMIN", "CREATOR")).toBe(false)
    expect(hasOrganizationPermission("ADMIN", "ADMIN")).toBe(true)
    expect(hasOrganizationPermission("ADMIN", "MEMBER")).toBe(true)
  })

  it("grants MEMBER only MEMBER permission", () => {
    expect(hasOrganizationPermission("MEMBER", "CREATOR")).toBe(false)
    expect(hasOrganizationPermission("MEMBER", "ADMIN")).toBe(false)
    expect(hasOrganizationPermission("MEMBER", "MEMBER")).toBe(true)
  })
})

describe("resolveCurrentUserOrganizationRole", () => {
  it("returns null when userId is undefined or user is not in members", () => {
    const members = [
      buildMember({ member: { id: 99, email: "other@example.com" } }),
    ]
    expect(resolveCurrentUserOrganizationRole(members, undefined)).toBeNull()
    expect(resolveCurrentUserOrganizationRole(members, 42)).toBeNull()
  })

  it("returns null when the matching membership is blocked", () => {
    const members = [buildMember({ role: "ADMIN", isBlocked: true })]
    expect(resolveCurrentUserOrganizationRole(members, 42)).toBeNull()
  })

  it("returns the role value for an active member", () => {
    const members = [buildMember({ role: "CREATOR" })]
    expect(resolveCurrentUserOrganizationRole(members, 42)).toBe("CREATOR")
  })
})

describe("canManageOrganization", () => {
  it("returns false when current user is null or undefined", () => {
    const members = [buildMember({ role: "CREATOR" })]
    expect(canManageOrganization(members, null)).toBe(false)
    expect(canManageOrganization(members, undefined)).toBe(false)
  })

  it("grants management permission to global ROLE_ADMIN regardless of membership", () => {
    expect(
      canManageOrganization([], { id: 1, roles: ["ROLE_USER", "ROLE_ADMIN"] })
    ).toBe(true)
  })

  it("grants management permission to active CREATOR and ADMIN members", () => {
    expect(
      canManageOrganization([buildMember({ role: "CREATOR" })], {
        id: 42,
        roles: ["ROLE_USER"],
      })
    ).toBe(true)
    expect(
      canManageOrganization([buildMember({ role: "ADMIN" })], {
        id: 42,
        roles: ["ROLE_USER"],
      })
    ).toBe(true)
  })

  it("denies management permission to regular MEMBER or blocked ADMIN", () => {
    expect(
      canManageOrganization([buildMember({ role: "MEMBER" })], {
        id: 42,
        roles: ["ROLE_USER"],
      })
    ).toBe(false)
    expect(
      canManageOrganization([buildMember({ role: "ADMIN", isBlocked: true })], {
        id: 42,
        roles: ["ROLE_USER"],
      })
    ).toBe(false)
  })
})
