import { describe, expect, it } from "vitest"
import {
  formatEstimatedTime,
  isValidEstimatedTimeString,
  parseEstimatedTime,
} from "./estimated-time"

describe("estimated-time", () => {
  it("formats minutes into work-week / work-day / hour / minute tokens", () => {
    expect(formatEstimatedTime(0)).toBe("0m")
    expect(formatEstimatedTime(-15)).toBe("0m")
    expect(formatEstimatedTime(45)).toBe("45m")
    expect(formatEstimatedTime(90)).toBe("1h 30m")
    expect(formatEstimatedTime(480)).toBe("1d")
    expect(formatEstimatedTime(2400)).toBe("1w")
    expect(formatEstimatedTime(2400 + 480 * 2 + 60 * 3 + 15)).toBe(
      "1w 2d 3h 15m"
    )
  })

  it("validates w/d/h/m time strings", () => {
    expect(isValidEstimatedTimeString("1w 2d 3h 30m")).toBe(true)
    expect(isValidEstimatedTimeString("3h30m")).toBe(true)
    expect(isValidEstimatedTimeString("45m")).toBe(true)
    expect(isValidEstimatedTimeString("  2H 15M  ")).toBe(true)
    expect(isValidEstimatedTimeString("")).toBe(false)
    expect(isValidEstimatedTimeString("   ")).toBe(false)
    expect(isValidEstimatedTimeString("3x")).toBe(false)
    expect(isValidEstimatedTimeString("120")).toBe(false)
  })

  it("parses valid time strings into total minutes and returns null for invalid input", () => {
    expect(parseEstimatedTime("45m")).toBe(45)
    expect(parseEstimatedTime("2h 30m")).toBe(150)
    expect(parseEstimatedTime("1w 1d 1h 1m")).toBe(2400 + 480 + 60 + 1)
    expect(parseEstimatedTime("invalid")).toBeNull()
    expect(parseEstimatedTime("")).toBeNull()
  })
})
