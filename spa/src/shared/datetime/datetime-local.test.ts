import { describe, expect, it } from "vitest"
import { format } from "date-fns"
import {
  localDateTimeInputToUtcIso,
  utcIsoToLocalDateTimeInput,
} from "./datetime-local"

describe("datetime-local", () => {
  describe("localDateTimeInputToUtcIso", () => {
    it("interprets a timezone-naive datetime-local string in the runtime local timezone and returns UTC ISO", () => {
      const localInput = "2026-11-30T15:00"
      const expectedUtc = new Date(localInput).toISOString()

      const result = localDateTimeInputToUtcIso(localInput)

      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value).toBe(expectedUtc)
        expect(result.value.endsWith("Z")).toBe(true)
      }
    })

    it("supports datetime-local values with seconds", () => {
      const localInput = "2026-07-15T09:30:45"
      const expectedUtc = new Date(localInput).toISOString()

      const result = localDateTimeInputToUtcIso(localInput)

      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value).toBe(expectedUtc)
      }
    })

    it("rejects impossible calendar dates such as February 30", () => {
      const result = localDateTimeInputToUtcIso("2026-02-30T15:00")

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("invalid_local_datetime")
      }
    })

    it("rejects empty strings and non-datetime-local formats", () => {
      expect(localDateTimeInputToUtcIso("").ok).toBe(false)
      expect(localDateTimeInputToUtcIso("2026-11-30").ok).toBe(false)
      expect(localDateTimeInputToUtcIso("2026-11-30T15:00:00Z").ok).toBe(false)
    })
  })

  describe("utcIsoToLocalDateTimeInput", () => {
    it("formats a UTC ISO instant into local YYYY-MM-DDTHH:mm using date-fns format", () => {
      const utcIso = "2026-11-30T14:00:00Z"
      const expectedLocal = format(new Date(utcIso), "yyyy-MM-dd'T'HH:mm")

      expect(utcIsoToLocalDateTimeInput(utcIso)).toBe(expectedLocal)
    })

    it("round-trips a UTC instant through datetime-local and back to the exact same UTC instant", () => {
      const originalUtc = "2026-06-15T18:45:00.000Z"

      const localPrefill = utcIsoToLocalDateTimeInput(originalUtc)
      const roundTripped = localDateTimeInputToUtcIso(localPrefill)

      expect(roundTripped.ok).toBe(true)
      if (roundTripped.ok) {
        expect(roundTripped.value).toBe(originalUtc)
      }
    })

    it("returns an empty string for null, undefined, empty, or invalid UTC strings", () => {
      expect(utcIsoToLocalDateTimeInput(null)).toBe("")
      expect(utcIsoToLocalDateTimeInput(undefined)).toBe("")
      expect(utcIsoToLocalDateTimeInput("")).toBe("")
      expect(utcIsoToLocalDateTimeInput("not-a-date")).toBe("")
    })
  })
})
