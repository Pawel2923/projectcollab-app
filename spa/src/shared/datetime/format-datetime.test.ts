import { describe, expect, it } from "vitest"
import { setLocale } from "@/paraglide/runtime"
import { formatUtcDateTime } from "./format-datetime"

describe("formatUtcDateTime", () => {
  it("formats a UTC instant in the target IANA timezone using Intl.DateTimeFormat", () => {
    const utcIso = "2026-11-30T13:00:00Z"

    const warsaw = formatUtcDateTime(utcIso, {
      locale: "en",
      timeZone: "Europe/Warsaw",
      preset: "dateTime",
    })
    const newYork = formatUtcDateTime(utcIso, {
      locale: "en",
      timeZone: "America/New_York",
      preset: "dateTime",
    })
    const tokyo = formatUtcDateTime(utcIso, {
      locale: "en",
      timeZone: "Asia/Tokyo",
      preset: "dateTime",
    })

    expect(warsaw).toContain("2:00")
    expect(newYork).toContain("8:00")
    expect(tokyo).toContain("10:00")
  })

  it("uses the active Paraglide app locale by default", () => {
    setLocale("pl", { reload: false })
    const plFormatted = formatUtcDateTime("2026-11-30T13:00:00Z", {
      timeZone: "Europe/Warsaw",
      preset: "time",
    })

    setLocale("en", { reload: false })
    const enFormatted = formatUtcDateTime("2026-11-30T13:00:00Z", {
      timeZone: "Europe/Warsaw",
      preset: "time",
    })

    expect(plFormatted).toBe("14:00")
    expect(enFormatted).toContain("2:00")
  })

  it("supports date-only preset and custom Intl.DateTimeFormatOptions", () => {
    const dateOnly = formatUtcDateTime("2026-11-30T23:30:00Z", {
      locale: "en",
      timeZone: "Europe/Warsaw",
      preset: "date",
    })

    expect(dateOnly).toContain("Dec 1, 2026")

    const custom = formatUtcDateTime("2026-11-30T13:00:00Z", {
      locale: "en",
      timeZone: "UTC",
      intlOptions: { year: "numeric", month: "2-digit", day: "2-digit" },
    })

    expect(custom).toBe("11/30/2026")
  })

  it("returns fallback string when input is null, undefined, or invalid", () => {
    expect(formatUtcDateTime(null, { fallback: "—" })).toBe("—")
    expect(formatUtcDateTime(undefined)).toBe("")
    expect(formatUtcDateTime("invalid-iso", { fallback: "N/A" })).toBe("N/A")
  })
})
