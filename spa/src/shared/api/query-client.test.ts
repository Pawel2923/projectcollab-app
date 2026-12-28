import { describe, expect, it } from "vitest"
import { createApiError } from "./api-error"
import { shouldRetryQuery } from "./query-client"

describe("shouldRetryQuery", () => {
  it("skips retries for deterministic 4xx client errors", () => {
    for (const status of [400, 401, 403, 404, 422]) {
      expect(shouldRetryQuery(0, createApiError(status, null))).toBe(false)
    }
  })

  it("retries once for transient 5xx, 429, and network errors", () => {
    expect(shouldRetryQuery(0, createApiError(500, null))).toBe(true)
    expect(shouldRetryQuery(0, createApiError(503, null))).toBe(true)
    expect(shouldRetryQuery(0, createApiError(429, null))).toBe(true)
    expect(shouldRetryQuery(0, new TypeError("Failed to fetch"))).toBe(true)
  })

  it("stops retrying after the first retry attempt", () => {
    expect(shouldRetryQuery(1, createApiError(500, null))).toBe(false)
    expect(shouldRetryQuery(2, new TypeError("Failed to fetch"))).toBe(false)
  })
})
