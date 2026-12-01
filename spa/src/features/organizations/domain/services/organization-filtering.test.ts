import { describe, expect, it } from "vitest"
import type { Organization } from "../models/organization"
import {
  calculateTotalPages,
  filterOrganizationsByName,
  generateOrganizationAcronym,
  getLegacyChatUrl,
  getLegacyOrganizationChatsUrl,
  getLegacyOrganizationProjectsUrl,
  getLegacyProjectSummaryUrl,
  getOrganizationMembersUrl,
  getOrganizationOverviewUrl,
  getOrganizationSettingsUrl,
  normalizeOrganizationsPage,
  parseOrganizationId,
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

describe("organization navigation URLs", () => {
  it("builds overview, members, settings, and legacy URLs", () => {
    expect(getOrganizationOverviewUrl(42)).toBe("/organizations/42/overview")
    expect(getOrganizationMembersUrl(42)).toBe("/organizations/42/members")
    expect(getOrganizationSettingsUrl(42)).toBe("/organizations/42/settings")
    expect(getLegacyOrganizationProjectsUrl(42)).toBe(
      "/organizations/42/projects"
    )
    expect(getLegacyProjectSummaryUrl(42, 7)).toBe(
      "/organizations/42/projects/7/summary"
    )
    expect(getLegacyOrganizationChatsUrl(42)).toBe("/organizations/42/chats")
    expect(getLegacyChatUrl(42, 13)).toBe("/organizations/42/chats/13")
  })
})

describe("parseOrganizationId", () => {
  it("parses positive integers from numbers and strings", () => {
    expect(parseOrganizationId(1)).toBe(1)
    expect(parseOrganizationId("42")).toBe(42)
    expect(parseOrganizationId("  99 ")).toBe(99)
  })

  it("returns null for invalid, non-positive, or non-integer values", () => {
    expect(parseOrganizationId(0)).toBeNull()
    expect(parseOrganizationId(-5)).toBeNull()
    expect(parseOrganizationId(1.5)).toBeNull()
    expect(parseOrganizationId("0")).toBeNull()
    expect(parseOrganizationId("-3")).toBeNull()
    expect(parseOrganizationId("abc")).toBeNull()
    expect(parseOrganizationId("12abc")).toBeNull()
    expect(parseOrganizationId(undefined)).toBeNull()
    expect(parseOrganizationId(null)).toBeNull()
  })
})

describe("generateOrganizationAcronym", () => {
  it("extracts up to 2 uppercase initials from multi-word and single-word names", () => {
    expect(generateOrganizationAcronym("Acme Engineering")).toBe("AE")
    expect(generateOrganizationAcronym("My Cool App")).toBe("MC")
    expect(generateOrganizationAcronym("ProjectCollab")).toBe("P")
    expect(generateOrganizationAcronym("  alpha-beta  gamma ")).toBe("AG")
  })

  it("returns empty string for empty or symbol-only names", () => {
    expect(generateOrganizationAcronym("")).toBe("")
    expect(generateOrganizationAcronym("   ")).toBe("")
    expect(generateOrganizationAcronym("---")).toBe("")
  })
})
