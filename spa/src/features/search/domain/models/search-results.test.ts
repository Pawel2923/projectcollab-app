import { describe, expect, it } from "vitest"
import {
  countSearchResults,
  createEmptySearchResults,
  hasSearchResults,
  normalizeSearchQuery,
  type GlobalSearchResults,
} from "./search-results"

describe("search-results domain helpers", () => {
  describe("normalizeSearchQuery", () => {
    it("trims surrounding whitespace from string queries", () => {
      expect(normalizeSearchQuery("  sprint planning  ")).toBe(
        "sprint planning"
      )
    })

    it("returns an empty string for whitespace-only or non-string inputs", () => {
      expect(normalizeSearchQuery("   \t\n  ")).toBe("")
      expect(normalizeSearchQuery(null)).toBe("")
      expect(normalizeSearchQuery(undefined)).toBe("")
      expect(normalizeSearchQuery(42)).toBe("")
    })
  })

  describe("createEmptySearchResults", () => {
    it("returns empty arrays for all search categories", () => {
      expect(createEmptySearchResults()).toEqual({
        issues: [],
        projects: [],
        organizations: [],
        chats: [],
        users: [],
      })
    })
  })

  describe("hasSearchResults and countSearchResults", () => {
    it("reports false and zero for empty results", () => {
      const empty = createEmptySearchResults()
      expect(hasSearchResults(empty)).toBe(false)
      expect(countSearchResults(empty)).toBe(0)
    })

    it("counts items across all categories", () => {
      const results: GlobalSearchResults = {
        issues: [
          {
            id: 1,
            title: "Fix login",
            key: "APP-1",
            type: "BUG",
            projectName: "App",
            projectId: 10,
            organizationId: 2,
          },
        ],
        projects: [
          {
            id: 10,
            name: "App",
            organizationName: "Acme",
            organizationId: 2,
          },
        ],
        organizations: [{ id: 2, name: "Acme" }],
        chats: [
          {
            id: 5,
            name: "General",
            organizationId: 2,
            organizationName: "Acme",
          },
        ],
        users: [{ id: 9, email: "alice@example.com", username: "alice" }],
      }

      expect(hasSearchResults(results)).toBe(true)
      expect(countSearchResults(results)).toBe(5)
    })
  })
})
