import { describe, expect, it, vi } from "vitest"
import { createApiError, type apiClient } from "@/shared/api"
import { HttpSearchGateway } from "./http-search-gateway"

describe("HttpSearchGateway", () => {
  it("requests /search with URL-encoded query and abort signal and maps the response", async () => {
    const getMock = vi.fn().mockResolvedValue({
      "@type": "SearchResult",
      issues: [],
      projects: [
        {
          id: 1,
          name: "Alpha & Beta",
          organizationName: "Org",
          organizationId: 2,
        },
      ],
      organizations: [],
      chats: [],
      users: [],
    })
    const gateway = new HttpSearchGateway({
      apiClient: { get: getMock } as unknown as typeof apiClient,
    })
    const controller = new AbortController()

    const result = await gateway.searchGlobal("Alpha & Beta", {
      signal: controller.signal,
    })

    expect(getMock).toHaveBeenCalledWith("/search?q=Alpha%20%26%20Beta", {
      signal: controller.signal,
    })
    expect(result).toEqual({
      ok: true,
      value: {
        issues: [],
        projects: [
          {
            id: 1,
            name: "Alpha & Beta",
            organizationName: "Org",
            organizationId: 2,
          },
        ],
        organizations: [],
        chats: [],
        users: [],
      },
    })
  })

  it("translates API errors into SearchError result", async () => {
    const getMock = vi
      .fn()
      .mockRejectedValue(createApiError(401, null, "Session expired"))
    const gateway = new HttpSearchGateway({
      apiClient: { get: getMock } as unknown as typeof apiClient,
    })

    const result = await gateway.searchGlobal("test")

    expect(result).toEqual({
      ok: false,
      error: {
        kind: "unauthorized",
        message: "Session expired",
      },
    })
  })
})
