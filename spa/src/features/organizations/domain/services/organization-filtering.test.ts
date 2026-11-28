import { describe, expect, it } from "vitest"
import type {
  InvitableUser,
  Organization,
  OrganizationMember,
} from "../models/organization"
import {
  calculateTotalPages,
  filterAvailableUsersForInvite,
  filterOrganizationsByName,
  getOrganizationMembersUrl,
  getOrganizationOverviewUrl,
  normalizeOrganizationsPage,
} from "./organization-filtering"

describe("filterOrganizationsByName", () => {
  const organizations: readonly Organization[] = [
    { id: 1, name: "Acme Engineering" },
    { id: 2, name: "Design Guild" },
    { id: 3, name: "Acme Marketing" },
  ]

  it("returns all organizations when query is empty or whitespace", () => {
    expect(filterOrganizationsByName(organizations, "")).toEqual(organizations)
    expect(filterOrganizationsByName(organizations, "   ")).toEqual(
      organizations
    )
  })

  it("filters organizations case-insensitively with trimmed query", () => {
    expect(filterOrganizationsByName(organizations, "  acme ")).toEqual([
      { id: 1, name: "Acme Engineering" },
      { id: 3, name: "Acme Marketing" },
    ])
  })
})

describe("filterAvailableUsersForInvite", () => {
  const users: readonly InvitableUser[] = [
    { id: 1, email: "alice@example.com", username: "Alice" },
    { id: 2, email: "bob@example.com", username: "Bob Builder" },
    { id: 3, email: "charlie@example.com" },
  ]

  const existingMembers: readonly OrganizationMember[] = [
    {
      id: 10,
      organizationId: 5,
      member: { id: 1, email: "alice@example.com", username: "Alice" },
      role: "CREATOR",
      isBlocked: false,
      joinedAt: "2026-01-01T00:00:00Z",
    },
  ]

  it("excludes existing organization members", () => {
    expect(filterAvailableUsersForInvite(users, existingMembers, "")).toEqual([
      { id: 2, email: "bob@example.com", username: "Bob Builder" },
      { id: 3, email: "charlie@example.com" },
    ])
  })

  it("filters remaining users by username or email case-insensitively", () => {
    expect(
      filterAvailableUsersForInvite(users, existingMembers, "builder")
    ).toEqual([{ id: 2, email: "bob@example.com", username: "Bob Builder" }])

    expect(
      filterAvailableUsersForInvite(users, existingMembers, "CHARLIE@")
    ).toEqual([{ id: 3, email: "charlie@example.com" }])
  })
})

describe("calculateTotalPages & normalizeOrganizationsPage", () => {
  it("calculates total pages cleanly with minimum of 1", () => {
    expect(calculateTotalPages(0, 12)).toBe(1)
    expect(calculateTotalPages(12, 12)).toBe(1)
    expect(calculateTotalPages(13, 12)).toBe(2)
    expect(calculateTotalPages(25, 12)).toBe(3)
    expect(calculateTotalPages(10, 0)).toBe(1)
  })

  it("normalizes page query values to positive integers >= 1", () => {
    expect(normalizeOrganizationsPage(undefined)).toBe(1)
    expect(normalizeOrganizationsPage("")).toBe(1)
    expect(normalizeOrganizationsPage("0")).toBe(1)
    expect(normalizeOrganizationsPage("-3")).toBe(1)
    expect(normalizeOrganizationsPage("abc")).toBe(1)
    expect(normalizeOrganizationsPage(2)).toBe(2)
    expect(normalizeOrganizationsPage("3")).toBe(3)
    expect(normalizeOrganizationsPage("2.9")).toBe(1)
  })
})

describe("organization legacy navigation URLs", () => {
  it("builds overview and members URLs", () => {
    expect(getOrganizationOverviewUrl(42)).toBe("/organizations/42/overview")
    expect(getOrganizationMembersUrl(42)).toBe("/organizations/42/members")
  })
})
