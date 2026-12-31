import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { isApiError, type ApiError } from "./api-error"
import {
  formatApiUrl,
  onAuthFailure,
  notifyAuthFailure,
  onEmailVerificationRequired,
  refreshTokens,
  setRefreshTokenResolver,
  apiFetch,
} from "./api-client"

describe("api-client helpers", () => {
  it("formats relative endpoints with /core-api prefix", () => {
    expect(formatApiUrl("/users/me")).toBe("/core-api/users/me")
    expect(formatApiUrl("users/me")).toBe("/core-api/users/me")
  })

  it("does not duplicate /core-api if already present", () => {
    expect(formatApiUrl("/core-api/auth/login")).toBe("/core-api/auth/login")
  })

  it("rejects absolute, protocol-relative, backslash-prefixed, and scheme URLs", () => {
    expect(() => formatApiUrl("https://example.com/api/test")).toThrow()
    expect(() => formatApiUrl("http://example.com/api/test")).toThrow()
    expect(() => formatApiUrl("//evil.example/core-api/users")).toThrow()
    expect(() => formatApiUrl("/\\evil.example/core-api/users")).toThrow()
    expect(() => formatApiUrl("javascript:alert(1)")).toThrow()
  })

  it("does not mistake a path starting with /core-api-other for /core-api", () => {
    expect(formatApiUrl("/core-api-other/test")).toBe(
      "/core-api/core-api-other/test"
    )
  })

  it("notifies auth failure subscribers and allows unsubscribing", () => {
    const listener1 = vi.fn()
    const listener2 = vi.fn()

    const unsubscribe1 = onAuthFailure(listener1)
    const unsubscribe2 = onAuthFailure(listener2)

    notifyAuthFailure()
    expect(listener1).toHaveBeenCalledTimes(1)
    expect(listener2).toHaveBeenCalledTimes(1)

    unsubscribe1()
    notifyAuthFailure()
    expect(listener1).toHaveBeenCalledTimes(1)
    expect(listener2).toHaveBeenCalledTimes(2)

    unsubscribe2()
  })

  it("setRefreshTokenResolver is a no-op for backward compatibility", () => {
    // Should not throw
    expect(() => setRefreshTokenResolver(() => "token")).not.toThrow()
    expect(() => setRefreshTokenResolver(null)).not.toThrow()
  })
})

describe("apiFetch auth failure and retry lifecycle", () => {
  let originalWindow: typeof window | undefined
  let mockLocation: { pathname: string; search?: string; href: string }

  beforeEach(() => {
    mockLocation = { pathname: "/dashboard", search: "", href: "" }
    originalWindow = globalThis.window
    // @ts-expect-error Mocking window in node environment
    globalThis.window = { location: mockLocation }
  })

  afterEach(() => {
    // @ts-expect-error Restoring window
    globalThis.window = originalWindow
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("retries request after successful token refresh on initial 401", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        status: 401,
        ok: false,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Unauthorized" }),
      })
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Refreshed" }),
      })
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ id: 1, name: "Alice" }),
      })
    vi.stubGlobal("fetch", fetchMock)

    const result = await apiFetch<{ id: number; name: string }>("/users/me")
    expect(result).toEqual({ id: 1, name: "Alice" })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("notifies auth failure subscribers and redirects when retry returns a second 401", async () => {
    const authFailureListener = vi.fn()
    const unsubscribe = onAuthFailure(authFailureListener)

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        status: 401,
        ok: false,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Unauthorized" }),
      })
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Refreshed" }),
      })
      .mockResolvedValueOnce({
        status: 401,
        ok: false,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Still Unauthorized" }),
      })
    vi.stubGlobal("fetch", fetchMock)

    await expect(apiFetch("/users/me")).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
      message: "Session expired",
    })

    expect(authFailureListener).toHaveBeenCalledTimes(1)
    expect(mockLocation.href).toBe("/signin?redirect=%2Fdashboard")

    unsubscribe()
  })

  it("notifies auth failure subscribers and redirects when initial 401 refresh fails", async () => {
    const authFailureListener = vi.fn()
    const unsubscribe = onAuthFailure(authFailureListener)

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        status: 401,
        ok: false,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Unauthorized" }),
      })
      .mockResolvedValueOnce({
        status: 401,
        ok: false,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Refresh token expired" }),
      })
    vi.stubGlobal("fetch", fetchMock)

    await expect(apiFetch("/users/me")).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
      message: "Session expired",
    })

    expect(authFailureListener).toHaveBeenCalledTimes(1)
    expect(mockLocation.href).toBe("/signin?redirect=%2Fdashboard")

    unsubscribe()
  })

  it("respects skipAuthRedirect option on second 401 failure", async () => {
    const authFailureListener = vi.fn()
    const unsubscribe = onAuthFailure(authFailureListener)

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        status: 401,
        ok: false,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Unauthorized" }),
      })
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Refreshed" }),
      })
      .mockResolvedValueOnce({
        status: 401,
        ok: false,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Still Unauthorized" }),
      })
    vi.stubGlobal("fetch", fetchMock)

    await expect(
      apiFetch("/users/me", { skipAuthRedirect: true })
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
      message: "Session expired",
    })

    expect(authFailureListener).toHaveBeenCalledTimes(1)
    expect(mockLocation.href).toBe("")

    unsubscribe()
  })

  it("preserves window.location.search in redirect target on auth failure", async () => {
    mockLocation.pathname = "/organizations/4/projects/9/list"
    mockLocation.search = "?status=open&page=2"

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        status: 401,
        ok: false,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Unauthorized" }),
      })
      .mockResolvedValueOnce({
        status: 401,
        ok: false,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Refresh failed" }),
      })
    vi.stubGlobal("fetch", fetchMock)

    await expect(apiFetch("/users/me")).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
    })

    expect(mockLocation.href).toBe(
      "/signin?redirect=%2Forganizations%2F4%2Fprojects%2F9%2Flist%3Fstatus%3Dopen%26page%3D2"
    )
  })

  it("does not redirect to /signin when already on a public route", async () => {
    const publicPaths = [
      "/",
      "/signin",
      "/signup",
      "/logout",
      "/verify-email",
      "/verify-email/verify",
      "/email-verified",
      "/reset-password",
      "/reset-password/form",
      "/policy",
      "/policy/privacy",
    ]

    for (const pathname of publicPaths) {
      mockLocation.pathname = pathname
      mockLocation.search = "?foo=bar"
      mockLocation.href = ""

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({
          status: 401,
          ok: false,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ message: "Unauthorized" }),
        })
        .mockResolvedValueOnce({
          status: 401,
          ok: false,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ message: "Refresh failed" }),
        })
      vi.stubGlobal("fetch", fetchMock)

      await expect(apiFetch("/users/me")).rejects.toMatchObject({
        name: "ApiError",
        status: 401,
      })
      expect(mockLocation.href).toBe("")
    }
  })

  it("parses 422 application/problem+json responses into ApiError with violations and codes", async () => {
    const payload = {
      status: 422,
      detail: "email: This value is not a valid email address.",
      violations: [
        {
          propertyPath: "email",
          message: "This value is not a valid email address.",
          code: "bd79c0ab-ddba-46cc-a703-a7a4b08de310",
        },
      ],
    }

    const fetchMock = vi.fn().mockResolvedValueOnce({
      status: 422,
      ok: false,
      headers: new Headers({
        "content-type": "application/problem+json; charset=utf-8",
      }),
      json: async () => payload,
      text: async () => JSON.stringify(payload),
    })
    vi.stubGlobal("fetch", fetchMock)

    let caughtError: unknown
    try {
      await apiFetch("/users", { method: "POST", body: { email: "bad" } })
    } catch (error: unknown) {
      caughtError = error
    }

    expect(isApiError(caughtError)).toBe(true)
    const apiError = caughtError as ApiError
    expect(apiError.status).toBe(422)
    expect(apiError.violations).toEqual([
      {
        propertyPath: "email",
        message: "This value is not a valid email address.",
        code: "bd79c0ab-ddba-46cc-a703-a7a4b08de310",
      },
    ])
  })

  it("notifies email verification listeners on 403 EMAIL_NOT_VERIFIED without triggering auth failure or token refresh", async () => {
    const authFailureListener = vi.fn()
    const verificationListener = vi.fn()
    const unsubscribeAuth = onAuthFailure(authFailureListener)
    const unsubscribeVerification =
      onEmailVerificationRequired(verificationListener)

    const fetchMock = vi.fn().mockResolvedValueOnce({
      status: 403,
      ok: false,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({
        code: "EMAIL_NOT_VERIFIED",
        detail: "Please verify your email address.",
      }),
    })
    vi.stubGlobal("fetch", fetchMock)

    await expect(apiFetch("/organizations")).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(verificationListener).toHaveBeenCalledTimes(1)
    expect(authFailureListener).not.toHaveBeenCalled()
    expect(mockLocation.href).toBe("")

    unsubscribeAuth()
    unsubscribeVerification()
  })

  it("does not notify email verification listeners on ordinary 403 Forbidden responses", async () => {
    const verificationListener = vi.fn()
    const unsubscribeVerification =
      onEmailVerificationRequired(verificationListener)

    const fetchMock = vi.fn().mockResolvedValueOnce({
      status: 403,
      ok: false,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ detail: "Access Denied." }),
    })
    vi.stubGlobal("fetch", fetchMock)

    await expect(apiFetch("/organizations/1")).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
    })

    expect(verificationListener).not.toHaveBeenCalled()
    unsubscribeVerification()
  })
})

describe("refreshTokens", () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("posts to /core-api/auth/refresh with no body — relies on refresh_token cookie", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      status: 200,
      ok: true,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ token: "new-jwt" }),
    })
    vi.stubGlobal("fetch", fetchMock)

    const result = await refreshTokens()
    expect(result).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith("/core-api/auth/refresh", {
      method: "POST",
      headers: {
        Accept: "application/ld+json, application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      credentials: "include",
      // No body — refresh_token cookie is automatic
    })
  })

  it("ignores the deprecated refreshToken argument and sends no body", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      status: 200,
      ok: true,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ token: "new-jwt" }),
    })
    vi.stubGlobal("fetch", fetchMock)

    const result = await refreshTokens("ignored-token")
    expect(result).toBe(true)
    // Confirm no body was sent
    const calledWith = fetchMock.mock.calls[0][1]
    expect(calledWith.body).toBeUndefined()
  })

  it("returns false when the refresh endpoint returns a non-ok status", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      status: 401,
      ok: false,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ error: "INVALID_REFRESH_TOKEN" }),
    })
    vi.stubGlobal("fetch", fetchMock)

    const result = await refreshTokens()
    expect(result).toBe(false)
  })
})
