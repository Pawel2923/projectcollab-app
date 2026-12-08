import { describe, expect, it } from "vitest"
import {
  calculateIssueTimeProgress,
  parseIssueTimeInput,
} from "./time-progress"

describe("time-progress", () => {
  it("returns null when estimated minutes are missing or zero", () => {
    expect(calculateIssueTimeProgress(30, null)).toBeNull()
    expect(calculateIssueTimeProgress(30, 0)).toBeNull()
    expect(calculateIssueTimeProgress(null, 60)).toBe(0)
  })

  it("calculates rounded percentage clamped between 0 and 100", () => {
    expect(calculateIssueTimeProgress(30, 60)).toBe(50)
    expect(calculateIssueTimeProgress(120, 60)).toBe(100)
    expect(calculateIssueTimeProgress(-10, 60)).toBe(0)
  })

  it("parses empty string as null, integer minutes, or formatted w/d/h/m strings", () => {
    expect(parseIssueTimeInput("")).toBeNull()
    expect(parseIssueTimeInput("   ")).toBeNull()
    expect(parseIssueTimeInput("90")).toBe(90)
    expect(parseIssueTimeInput("1h 30m")).toBe(90)
    expect(parseIssueTimeInput("invalid")).toBeUndefined()
  })
})
