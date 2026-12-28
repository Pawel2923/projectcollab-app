import { describe, expect, it, vi } from "vitest"
import {
  DEFAULT_MAX_COLLECTION_PAGES,
  fetchAllHydraPages,
  MAX_COLLECTION_PAGE_SIZE,
  type HydraCollectionPageDto,
} from "./fetch-all-pages"

describe("fetchAllHydraPages", () => {
  it("requests page=1 with bounded itemsPerPage=200 and stops after a single page when no next page exists", async () => {
    const get = vi.fn().mockResolvedValue({
      member: [{ id: 1 }, { id: 2 }],
      totalItems: 2,
    } satisfies HydraCollectionPageDto<{ id: number }>)

    const result = await fetchAllHydraPages<{ id: number }>(
      { get },
      "/core-api/issues?projectId=11"
    )

    expect(get).toHaveBeenCalledTimes(1)
    expect(get).toHaveBeenCalledWith(
      `/core-api/issues?projectId=11&page=1&itemsPerPage=${MAX_COLLECTION_PAGE_SIZE}`
    )
    expect(result.member).toEqual([{ id: 1 }, { id: 2 }])
    expect(result.totalItems).toBe(2)
  })

  it("strips any legacy pagination=false parameter from the endpoint", async () => {
    const get = vi.fn().mockResolvedValue({
      member: [{ id: 1 }],
      totalItems: 1,
    })

    await fetchAllHydraPages<{ id: number }>(
      { get },
      "/core-api/project_roles?pagination=false"
    )

    expect(get).toHaveBeenCalledWith(
      `/core-api/project_roles?page=1&itemsPerPage=${MAX_COLLECTION_PAGE_SIZE}`
    )
  })

  it("follows hydra view.next across multiple pages and merges members", async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce({
        member: [{ id: 1 }, { id: 2 }],
        totalItems: 4,
        view: {
          next: "/core-api/issues?projectId=11&page=2&itemsPerPage=2",
        },
      })
      .mockResolvedValueOnce({
        member: [{ id: 3 }, { id: 4 }],
        totalItems: 4,
        view: {},
      })

    const result = await fetchAllHydraPages<{ id: number }>(
      { get },
      "/core-api/issues?projectId=11",
      { itemsPerPage: 2 }
    )

    expect(get).toHaveBeenCalledTimes(2)
    expect(get).toHaveBeenNthCalledWith(
      1,
      "/core-api/issues?projectId=11&page=1&itemsPerPage=2"
    )
    expect(get).toHaveBeenNthCalledWith(
      2,
      "/core-api/issues?projectId=11&page=2&itemsPerPage=2"
    )
    expect(result.member).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }])
    expect(result.totalItems).toBe(4)
  })

  it("supports hydra:member and hydra:view['hydra:next'] shapes", async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce({
        "hydra:member": [{ id: 10 }],
        "hydra:totalItems": 2,
        "hydra:view": {
          "hydra:next": "/core-api/sprints?project=5&page=2&itemsPerPage=1",
        },
      })
      .mockResolvedValueOnce({
        "hydra:member": [{ id: 20 }],
        "hydra:totalItems": 2,
      })

    const result = await fetchAllHydraPages<{ id: number }>(
      { get },
      "/core-api/sprints?project=5",
      { itemsPerPage: 1 }
    )

    expect(get).toHaveBeenCalledTimes(2)
    expect(result.member).toEqual([{ id: 10 }, { id: 20 }])
    expect(result["hydra:member"]).toEqual([{ id: 10 }, { id: 20 }])
    expect(result.totalItems).toBe(2)
  })

  it("stops cleanly at maxPages safety cap even when server keeps returning view.next", async () => {
    const get = vi.fn().mockImplementation((url: string) => {
      const page = Number(
        new URL(url, "http://localhost").searchParams.get("page") ?? "1"
      )
      return Promise.resolve({
        member: [{ id: page }],
        totalItems: 9999,
        view: {
          next: `/core-api/issues?projectId=1&page=${page + 1}&itemsPerPage=1`,
        },
      })
    })

    const result = await fetchAllHydraPages<{ id: number }>(
      { get },
      "/core-api/issues?projectId=1",
      { itemsPerPage: 1, maxPages: 3 }
    )

    expect(DEFAULT_MAX_COLLECTION_PAGES).toBe(25)
    expect(get).toHaveBeenCalledTimes(3)
    expect(result.member).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }])
  })
})
