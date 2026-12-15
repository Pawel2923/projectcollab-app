import { describe, expect, it, vi } from "vitest"
import { err, ok } from "@/shared/result"
import { createSearchError } from "../../domain/errors/search-error"
import { createEmptySearchResults } from "../../domain/models/search-results"
import type { SearchGatewayPort } from "../../domain/ports/search-gateway.port"
import { executeSearchGlobal } from "./search-global.use-case"

describe("executeSearchGlobal", () => {
  it("returns empty results immediately without calling gateway when query is empty or whitespace", async () => {
    const searchGlobal = vi.fn()
    const gateway: SearchGatewayPort = { searchGlobal }

    const result = await executeSearchGlobal(gateway, { query: "   " })

    expect(result).toEqual(ok(createEmptySearchResults()))
    expect(searchGlobal).not.toHaveBeenCalled()
  })

  it("trims the query and forwards the abort signal to the gateway", async () => {
    const expectedResults = {
      ...createEmptySearchResults(),
      organizations: [{ id: 1, name: "Acme" }],
    }
    const searchGlobal = vi.fn().mockResolvedValue(ok(expectedResults))
    const gateway: SearchGatewayPort = { searchGlobal }
    const controller = new AbortController()

    const result = await executeSearchGlobal(gateway, {
      query: "  Acme ",
      signal: controller.signal,
    })

    expect(searchGlobal).toHaveBeenCalledWith("Acme", {
      signal: controller.signal,
    })
    expect(result).toEqual(ok(expectedResults))
  })

  it("propagates gateway errors", async () => {
    const error = createSearchError("network", "Offline")
    const gateway: SearchGatewayPort = {
      searchGlobal: vi.fn().mockResolvedValue(err(error)),
    }

    const result = await executeSearchGlobal(gateway, { query: "bug" })

    expect(result).toEqual(err(error))
  })
})
