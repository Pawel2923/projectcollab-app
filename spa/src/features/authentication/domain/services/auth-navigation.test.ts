import { describe, it, expect } from "vitest"
import {
  buildAppUrl,
  DEFAULT_POST_LOGOUT_REDIRECT,
  getPostLoginRedirect,
} from "./auth-navigation"

describe("getPostLoginRedirect", () => {
  it("defaults to /organizations when redirectUrl is not provided", () => {
    expect(getPostLoginRedirect()).toBe("/organizations")
    expect(getPostLoginRedirect("")).toBe("/organizations")
  })

  it("defaults to /organizations for root path /", () => {
    expect(getPostLoginRedirect("/")).toBe("/organizations")
  })

  it("defaults to /organizations for auth-related paths including query, hash, trailing slash, and case variants", () => {
    expect(getPostLoginRedirect("/signin")).toBe("/organizations")
    expect(getPostLoginRedirect("/signin?redirect=/organizations")).toBe(
      "/organizations"
    )
    expect(getPostLoginRedirect("/signin#section")).toBe("/organizations")
    expect(getPostLoginRedirect("/signin/")).toBe("/organizations")
    expect(getPostLoginRedirect("/SIGNIN")).toBe("/organizations")
    expect(getPostLoginRedirect("/signup")).toBe("/organizations")
    expect(getPostLoginRedirect("/logout")).toBe("/organizations")
    expect(getPostLoginRedirect("/verify-email")).toBe("/organizations")
    expect(getPostLoginRedirect("/verify-email/verify?token=abc")).toBe(
      "/organizations"
    )
    expect(getPostLoginRedirect("/reset-password")).toBe("/organizations")
    expect(getPostLoginRedirect("/reset-password/form?token=abc")).toBe(
      "/organizations"
    )
    expect(getPostLoginRedirect("/?foo=bar")).toBe("/organizations")
  })

  it("rejects protocol-relative, backslash-prefixed, control-char, and external URLs", () => {
    expect(getPostLoginRedirect("//evil.com")).toBe("/organizations")
    expect(getPostLoginRedirect("/\\evil.com")).toBe("/organizations")
    expect(getPostLoginRedirect("/organizations\r\nfoo")).toBe("/organizations")
    expect(getPostLoginRedirect("https://evil.com")).toBe("/organizations")
    expect(getPostLoginRedirect("javascript:alert(1)")).toBe("/organizations")
  })

  it("accepts valid application paths", () => {
    expect(getPostLoginRedirect("/projects/1")).toBe("/projects/1")
    expect(getPostLoginRedirect("/organizations/123/settings")).toBe(
      "/organizations/123/settings"
    )
    expect(getPostLoginRedirect("/dashboard?tab=activity")).toBe(
      "/dashboard?tab=activity"
    )
  })
})

describe("buildAppUrl", () => {
  it("exports /signin as the default post-logout redirect path", () => {
    expect(DEFAULT_POST_LOGOUT_REDIRECT).toBe("/signin")
  })

  it("prefixes relative routes with the SPA base path", () => {
    expect(buildAppUrl("/signin", "/spa/")).toBe("/spa/signin")
    expect(buildAppUrl("/signin", "/spa")).toBe("/spa/signin")
    expect(buildAppUrl("signin", "/spa/")).toBe("/spa/signin")
  })

  it("preserves root-mounted paths when base path is /", () => {
    expect(buildAppUrl("/signin", "/")).toBe("/signin")
    expect(buildAppUrl("/", "/")).toBe("/")
  })

  it("handles root path with a non-root base path", () => {
    expect(buildAppUrl("/", "/spa/")).toBe("/spa/")
  })

  it("does not double-prefix paths that already start with the base path", () => {
    expect(buildAppUrl("/spa/signin", "/spa/")).toBe("/spa/signin")
  })
})
