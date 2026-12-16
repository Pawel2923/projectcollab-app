import { describe, expect, it } from "vitest"
import {
  asOptionalUtcIsoString,
  isUtcIsoString,
  toUtcIsoString,
} from "./utc-instant"

describe("utc-instant", () => {
  describe("toUtcIsoString", () => {
    it("accepts canonical UTC ISO-8601 strings ending in Z as opaque instants", () => {
      const result = toUtcIsoString("2026-11-30T14:00:00Z")

      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value).toBe("2026-11-30T14:00:00Z")
      }
    })

    it("normalizes ISO-8601 strings with explicit timezone offsets to UTC", () => {
      const result = toUtcIsoString("2026-11-30T14:00:00+01:00")

      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value).toBe("2026-11-30T13:00:00.000Z")
      }
    })

    it("rejects timezone-naive datetime strings at the API instant boundary", () => {
      const result = toUtcIsoString("2026-11-30T14:00:00")

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("invalid_utc_instant")
      }
    })

    it("rejects malformed calendar dates and relative strings", () => {
      expect(toUtcIsoString("2026-02-30T14:00:00Z").ok).toBe(false)
      expect(toUtcIsoString("tomorrow").ok).toBe(false)
      expect(toUtcIsoString("").ok).toBe(false)
    })
  })

  describe("isUtcIsoString", () => {
    it("returns true for valid ISO-8601 UTC instants with timezone designator", () => {
      expect(isUtcIsoString("2026-11-30T14:00:00Z")).toBe(true)
      expect(isUtcIsoString("2026-11-30T14:00:00.000Z")).toBe(true)
      expect(isUtcIsoString("2026-11-30T14:00:00+02:00")).toBe(true)
    })

    it("returns false for non-strings, empty strings, or naive datetimes", () => {
      expect(isUtcIsoString(null)).toBe(false)
      expect(isUtcIsoString(12345)).toBe(false)
      expect(isUtcIsoString("2026-11-30T14:00")).toBe(false)
      expect(isUtcIsoString("invalid")).toBe(false)
    })
  })

  describe("asOptionalUtcIsoString", () => {
    it("returns undefined for null, undefined, empty, or invalid inputs", () => {
      expect(asOptionalUtcIsoString(undefined)).toBeUndefined()
      expect(asOptionalUtcIsoString(null)).toBeUndefined()
      expect(asOptionalUtcIsoString("")).toBeUndefined()
      expect(asOptionalUtcIsoString("not-a-date")).toBeUndefined()
    })

    it("normalizes valid API ISO strings into opaque UtcIsoString values", () => {
      expect(asOptionalUtcIsoString("2026-11-30T15:00:00+01:00")).toBe(
        "2026-11-30T14:00:00.000Z"
      )
    })
  })
})
