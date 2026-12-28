import { describe, expect, it, vi } from "vitest"
import { createApiError } from "@/shared/api"
import { HttpChatMentionCatalogAdapter } from "./http-chat-mention-catalog"

describe("HttpChatMentionCatalogAdapter", () => {
  it("fetches organization projects and loads issues and sprints across all accessible projects plus linkedProjectId", async () => {
    const get = vi.fn(async (endpoint: string) => {
      if (
        endpoint ===
        "/core-api/projects?organizationId=5&page=1&itemsPerPage=200"
      ) {
        return {
          member: [
            {
              id: 10,
              name: "Platform",
              organization: "/core-api/organizations/5",
            },
          ],
        }
      }
      if (
        endpoint === "/core-api/issues?projectId=10&page=1&itemsPerPage=200"
      ) {
        return {
          member: [
            {
              id: 101,
              key: "PLAT-1",
              title: "Setup",
              project: "/core-api/projects/10",
            },
          ],
        }
      }
      if (endpoint === "/core-api/sprints?project=10&page=1&itemsPerPage=200") {
        return {
          member: [
            {
              id: 201,
              name: "Sprint 1",
              startDate: "2026-12-01T00:00:00Z",
              endDate: "2026-12-14T23:59:59Z",
              project: "/core-api/projects/10",
            },
          ],
        }
      }
      if (
        endpoint === "/core-api/issues?projectId=99&page=1&itemsPerPage=200"
      ) {
        return {
          member: [
            {
              id: 199,
              key: "LINK-9",
              title: "Linked issue",
              project: "/core-api/projects/99",
            },
          ],
        }
      }
      if (endpoint === "/core-api/sprints?project=99&page=1&itemsPerPage=200") {
        return { member: [] }
      }
      throw new Error(`Unexpected endpoint: ${endpoint}`)
    })

    const adapter = new HttpChatMentionCatalogAdapter({
      apiClient: { get } as never,
    })

    const result = await adapter.fetchMentionResources({
      organizationId: 5,
      linkedProjectId: 99,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) {
      return
    }
    expect(result.value.projects).toHaveLength(1)
    expect(result.value.issues.map((i) => i.key)).toEqual(["PLAT-1", "LINK-9"])
    expect(result.value.sprints.map((s) => s.name)).toEqual(["Sprint 1"])
  })

  it("tolerates partial 403/404 sub-request failures without failing the whole mention catalog", async () => {
    const get = vi.fn(async (endpoint: string) => {
      if (
        endpoint ===
        "/core-api/projects?organizationId=5&page=1&itemsPerPage=200"
      ) {
        return {
          member: [
            {
              id: 10,
              name: "Platform",
              organization: "/core-api/organizations/5",
            },
          ],
        }
      }
      if (
        endpoint === "/core-api/issues?projectId=10&page=1&itemsPerPage=200"
      ) {
        throw createApiError(403, null, "Forbidden")
      }
      if (endpoint === "/core-api/sprints?project=10&page=1&itemsPerPage=200") {
        return {
          member: [
            {
              id: 201,
              name: "Sprint 1",
              project: "/core-api/projects/10",
            },
          ],
        }
      }
      throw new Error(`Unexpected endpoint: ${endpoint}`)
    })

    const adapter = new HttpChatMentionCatalogAdapter({
      apiClient: { get } as never,
    })

    const result = await adapter.fetchMentionResources({ organizationId: 5 })

    expect(result.ok).toBe(true)
    if (!result.ok) {
      return
    }
    expect(result.value.projects).toHaveLength(1)
    expect(result.value.issues).toEqual([])
    expect(result.value.sprints).toHaveLength(1)
  })

  it("returns empty resources gracefully when projects endpoint returns 403 or 404", async () => {
    const get = vi.fn(async () => {
      throw createApiError(403, null, "Forbidden")
    })

    const adapter = new HttpChatMentionCatalogAdapter({
      apiClient: { get } as never,
    })

    const result = await adapter.fetchMentionResources({ organizationId: 5 })
    expect(result.ok).toBe(true)
    if (!result.ok) {
      return
    }
    expect(result.value).toEqual({ projects: [], issues: [], sprints: [] })
  })
})
