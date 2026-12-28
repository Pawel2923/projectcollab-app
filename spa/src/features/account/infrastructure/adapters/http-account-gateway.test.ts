import { describe, expect, it, vi } from "vitest"
import { createApiError } from "@/shared/api/api-error"
import { HttpAccountGateway } from "./http-account-gateway"

describe("HttpAccountGateway profile image methods", () => {
  it("uploads profile image as FormData to /users/me/image", async () => {
    const postMock = vi.fn().mockResolvedValue({
      id: 7,
      imageVersion: "abcdef0123456789",
      imageUrl: "/core-api/users/7/image?v=abcdef0123456789",
    })
    const gateway = new HttpAccountGateway({
      apiClient: {
        post: postMock,
      } as never,
    })

    const blob = new Blob(["webp-bytes"], { type: "image/webp" })
    const result = await gateway.uploadProfileImage({
      file: blob,
      fileName: "profile-image.webp",
    })

    expect(postMock).toHaveBeenCalledTimes(1)
    expect(postMock.mock.calls[0]?.[0]).toBe("/users/me/image")
    const formData = postMock.mock.calls[0]?.[1]
    expect(formData).toBeInstanceOf(FormData)
    expect((formData as FormData).get("file")).toBeInstanceOf(File)
    expect(result).toEqual({
      ok: true,
      value: {
        id: 7,
        imageVersion: "abcdef0123456789",
        imageUrl: "/core-api/users/7/image?v=abcdef0123456789",
      },
    })
  })

  it("maps HTTP 413, 415, 429, and backend error codes for profile image uploads", async () => {
    const cases = [
      {
        error: createApiError(413, { message: "Too large" }),
        expectedKind: "image_too_large",
      },
      {
        error: createApiError(415, { message: "Unsupported" }),
        expectedKind: "invalid_image_type",
      },
      {
        error: createApiError(429, { message: "Rate limited" }),
        expectedKind: "too_many_requests",
      },
      {
        error: createApiError(422, {
          error: "IMAGE_INVALID_ASPECT_RATIO",
          message: "Must be 1:1",
        }),
        expectedKind: "invalid_image_aspect_ratio",
      },
      {
        error: createApiError(422, {
          error: "IMAGE_DIMENSIONS_TOO_LARGE",
          message: "Too wide",
        }),
        expectedKind: "invalid_image_dimensions",
      },
      {
        error: createApiError(422, {
          error: "IMAGE_ANIMATED_NOT_SUPPORTED",
          message: "Animated",
        }),
        expectedKind: "animated_image_not_supported",
      },
      {
        error: createApiError(422, {
          error: "IMAGE_EMPTY_FILE",
          message: "Empty",
        }),
        expectedKind: "invalid_image_type",
      },
    ] as const

    for (const testCase of cases) {
      const gateway = new HttpAccountGateway({
        apiClient: {
          post: vi.fn().mockRejectedValue(testCase.error),
        } as never,
      })

      const result = await gateway.uploadProfileImage({
        file: new Blob(["x"], { type: "image/webp" }),
      })

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe(testCase.expectedKind)
      }
    }
  })

  it("removes profile image via DELETE /users/me/image", async () => {
    const deleteMock = vi.fn().mockResolvedValue(null)
    const gateway = new HttpAccountGateway({
      apiClient: {
        delete: deleteMock,
      } as never,
    })

    const result = await gateway.removeProfileImage()

    expect(deleteMock).toHaveBeenCalledWith("/users/me/image")
    expect(result).toEqual({ ok: true, value: undefined })
  })

  it("maps 429 on removeProfileImage to too_many_requests", async () => {
    const gateway = new HttpAccountGateway({
      apiClient: {
        delete: vi.fn().mockRejectedValue(createApiError(429, null, "Slow")),
      } as never,
    })

    const result = await gateway.removeProfileImage()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("too_many_requests")
    }
  })

  it("sends currentPassword in DELETE /users/me body when provided", async () => {
    const deleteMock = vi.fn().mockResolvedValue(null)
    const gateway = new HttpAccountGateway({
      apiClient: {
        delete: deleteMock,
      } as never,
    })

    const result = await gateway.deleteAccount({
      currentPassword: "SecretPassword!1",
    })

    expect(deleteMock).toHaveBeenCalledWith("/users/me", {
      body: { currentPassword: "SecretPassword!1" },
    })
    expect(result).toEqual({ ok: true, value: undefined })
  })

  it("omits DELETE /users/me body for OAuth-only account deletion", async () => {
    const deleteMock = vi.fn().mockResolvedValue(null)
    const gateway = new HttpAccountGateway({
      apiClient: {
        delete: deleteMock,
      } as never,
    })

    const result = await gateway.deleteAccount()

    expect(deleteMock).toHaveBeenCalledWith("/users/me")
    expect(result).toEqual({ ok: true, value: undefined })
  })

  it("maps 5xx API failures to a safe server domain error without leaking internal details", async () => {
    const gateway = new HttpAccountGateway({
      apiClient: {
        get: vi.fn().mockRejectedValue(
          createApiError(503, {
            detail: "SQLSTATE[08006] connection refused",
          })
        ),
      } as never,
    })

    const result = await gateway.listOAuthConnections()
    expect(result).toEqual({
      ok: false,
      error: { kind: "server", message: "" },
    })
  })

  it("maps network TypeError failures to a network domain error", async () => {
    const gateway = new HttpAccountGateway({
      apiClient: {
        patch: vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
      } as never,
    })

    const result = await gateway.updateProfile({
      username: "alice",
      email: "alice@example.com",
    })
    expect(result).toEqual({
      ok: false,
      error: { kind: "network", message: "" },
    })
  })
})
