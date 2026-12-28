import { describe, expect, it } from "vitest"
import { createApiError } from "@/shared/api"
import { SearchMapper } from "./search.mapper"

describe("SearchMapper", () => {
  describe("toGlobalSearchResults", () => {
    it("maps a complete API Platform JSON-LD SearchResult payload", () => {
      const dto = {
        "@context": "/core-api/contexts/SearchResult",
        "@id": "/core-api/search",
        "@type": "SearchResult",
        issues: [
          {
            id: 11,
            title: "Fix header layout",
            key: "WEB-11",
            type: "BUG",
            projectName: "Web App",
            projectId: 3,
            organizationId: 1,
          },
        ],
        projects: [
          {
            id: 3,
            name: "Web App",
            organizationName: "Acme Corp",
            organizationId: 1,
          },
        ],
        organizations: [{ id: 1, name: "Acme Corp" }],
        chats: [
          {
            id: 7,
            name: "Engineering",
            organizationId: 1,
            organizationName: "Acme Corp",
          },
        ],
        users: [
          {
            id: 42,
            email: "alice@example.com",
            username: "alice",
          },
        ],
      }

      expect(SearchMapper.toGlobalSearchResults(dto)).toEqual({
        issues: [
          {
            id: 11,
            title: "Fix header layout",
            key: "WEB-11",
            type: "BUG",
            projectName: "Web App",
            projectId: 3,
            organizationId: 1,
          },
        ],
        projects: [
          {
            id: 3,
            name: "Web App",
            organizationName: "Acme Corp",
            organizationId: 1,
          },
        ],
        organizations: [{ id: 1, name: "Acme Corp" }],
        chats: [
          {
            id: 7,
            name: "Engineering",
            organizationId: 1,
            organizationName: "Acme Corp",
          },
        ],
        users: [
          {
            id: 42,
            email: "alice@example.com",
            username: "alice",
          },
        ],
      })
    })

    it("defaults missing categories and filters out malformed records", () => {
      const dto = {
        issues: [
          { id: "bad", title: "Invalid id" },
          {
            id: 5,
            title: "Valid issue",
            key: "PRJ-5",
            type: "TASK",
            projectName: "Core",
            projectId: 2,
            organizationId: 1,
          },
        ],
        organizations: [{ id: 1 }],
      }

      expect(SearchMapper.toGlobalSearchResults(dto)).toEqual({
        issues: [
          {
            id: 5,
            title: "Valid issue",
            key: "PRJ-5",
            type: "TASK",
            projectName: "Core",
            projectId: 2,
            organizationId: 1,
          },
        ],
        projects: [],
        organizations: [],
        chats: [],
        users: [],
      })
    })
  })

  describe("toError", () => {
    it("maps 401 and 403 ApiError statuses", () => {
      expect(
        SearchMapper.toError(createApiError(401, null, "Unauthorized"))
      ).toEqual({
        kind: "unauthorized",
        message: "Unauthorized",
      })

      expect(
        SearchMapper.toError(createApiError(403, null, "Forbidden"))
      ).toEqual({
        kind: "forbidden",
        message: "Forbidden",
      })
    })

    it("maps network TypeError and unknown errors", () => {
      expect(SearchMapper.toError(new TypeError("Failed to fetch"))).toEqual({
        kind: "network",
        message: "Failed to fetch",
      })

      expect(SearchMapper.toError(new Error("Unexpected"))).toEqual({
        kind: "unknown",
        message: "Unexpected",
      })
    })
  })
})
