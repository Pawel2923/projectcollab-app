import { describe, expect, it } from "vitest"
import {
  DEFAULT_POLICY_REFERER,
  sanitizePolicyReferer,
} from "./policy-navigation"

describe("sanitizePolicyReferer", () => {
  it("defaults to root path when referer is missing or non-string", () => {
    expect(sanitizePolicyReferer()).toBe(DEFAULT_POLICY_REFERER)
    expect(sanitizePolicyReferer(undefined)).toBe("/")
    expect(sanitizePolicyReferer(null)).toBe("/")
    expect(sanitizePolicyReferer(42)).toBe("/")
    expect(sanitizePolicyReferer("")).toBe("/")
    expect(sanitizePolicyReferer("   ")).toBe("/")
  })

  it("allows safe relative same-origin paths", () => {
    expect(sanitizePolicyReferer("/")).toBe("/")
    expect(sanitizePolicyReferer("/signin")).toBe("/signin")
    expect(sanitizePolicyReferer("  /account?tab=profile#top  ")).toBe(
      "/account?tab=profile#top"
    )
    expect(sanitizePolicyReferer("/organizations/12/settings")).toBe(
      "/organizations/12/settings"
    )
  })

  it("rejects external URLs, protocol-relative URLs, backslash prefixes, and schemes", () => {
    expect(sanitizePolicyReferer("https://evil.example/phish")).toBe("/")
    expect(sanitizePolicyReferer("http://evil.example/phish")).toBe("/")
    expect(sanitizePolicyReferer("//evil.example/phish")).toBe("/")
    expect(sanitizePolicyReferer("/\\evil.example/phish")).toBe("/")
    expect(sanitizePolicyReferer("javascript:alert(1)")).toBe("/")
    expect(sanitizePolicyReferer("data:text/html,<h1>x</h1>")).toBe("/")
    expect(sanitizePolicyReferer("signin")).toBe("/")
  })

  it("rejects control characters and encoded newline injection attempts", () => {
    expect(sanitizePolicyReferer("/signin\r\nSet-Cookie:a=b")).toBe("/")
    expect(sanitizePolicyReferer("/signin\u0000")).toBe("/")
    expect(sanitizePolicyReferer("/signin\tfoo")).toBe("/")
  })
})
