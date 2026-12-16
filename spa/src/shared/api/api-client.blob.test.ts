import { afterEach, describe, expect, it, vi } from "vitest"
import { apiFetchBlob } from "./api-client"
import { isApiError } from "./api-error"

describe("apiFetchBlob", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("downloads a blob with credentials included", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("binary-file-content", {
        status: 200,
        headers: { "Content-Type": "application/octet-stream" },
      })
    )

    const blob = await apiFetchBlob("/core-api/attachments/7/download")

    expect(blob).toBeInstanceOf(Blob)
    expect(await blob.text()).toBe("binary-file-content")
    expect(fetchMock).toHaveBeenCalledWith(
      "/core-api/attachments/7/download",
      expect.objectContaining({
        method: "GET",
        credentials: "include",
      })
    )
  })

  it("refreshes tokens and retries once on 401", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(
        new Response("refreshed-content", {
          status: 200,
          headers: { "Content-Type": "text/plain" },
        })
      )

    const blob = await apiFetchBlob("/core-api/attachments/7/download")

    expect(await blob.text()).toBe("refreshed-content")
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/core-api/auth/refresh",
      expect.objectContaining({ method: "POST", credentials: "include" })
    )
  })

  it("throws ApiError on 403 forbidden response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "Access Denied." }), {
        status: 403,
        headers: { "Content-Type": "application/problem+json" },
      })
    )

    await expect(
      apiFetchBlob("/core-api/attachments/7/download")
    ).rejects.toSatisfy(
      (error: unknown) =>
        isApiError(error) &&
        error.status === 403 &&
        error.message === "Access Denied."
    )
  })
})
