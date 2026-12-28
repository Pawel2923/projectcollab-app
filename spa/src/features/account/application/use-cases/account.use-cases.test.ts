import { describe, expect, it, vi } from "vitest"
import type { AccountGateway } from "../../domain/ports/account-gateway"
import {
  createDeleteAccountUseCase,
  createExportPersonalDataUseCase,
  createRemoveProfileImageUseCase,
  createUpdateProfileUseCase,
  createUploadProfileImageUseCase,
} from "./account.use-cases"

function makeGateway(overrides: Partial<AccountGateway> = {}): AccountGateway {
  return {
    updateProfile: vi.fn(),
    uploadProfileImage: vi.fn(),
    removeProfileImage: vi.fn(),
    exportPersonalData: vi.fn(),
    deleteAccount: vi.fn(),
    listOAuthConnections: vi.fn(),
    ...overrides,
  }
}

describe("account use cases", () => {
  it("updates profile and trims username/email", async () => {
    const gateway = makeGateway({
      updateProfile: vi.fn().mockResolvedValue({
        ok: true,
        value: {
          id: 1,
          email: "alice@example.com",
          username: "Alice",
          roles: ["ROLE_USER"],
          registeredAt: "2026-01-01T00:00:00Z",
          isVerified: true,
          emailChanged: false,
        },
      }),
    })

    const useCase = createUpdateProfileUseCase(gateway)
    const result = await useCase.execute({
      username: "  Alice  ",
      email: "  alice@example.com ",
    })

    expect(gateway.updateProfile).toHaveBeenCalledWith({
      username: "Alice",
      email: "alice@example.com",
    })
    expect(result.ok).toBe(true)
  })

  it("uploads valid profile image via gateway", async () => {
    const blob = new Blob(["webp-bytes"], { type: "image/webp" })
    const gateway = makeGateway({
      uploadProfileImage: vi.fn().mockResolvedValue({
        ok: true,
        value: {
          id: 1,
          imageVersion: "abcdef0123456789",
          imageUrl: "/core-api/users/1/image?v=abcdef0123456789",
        },
      }),
    })

    const useCase = createUploadProfileImageUseCase(gateway)
    const result = await useCase.execute({
      file: blob,
      fileName: "profile-image.webp",
    })

    expect(gateway.uploadProfileImage).toHaveBeenCalledWith({
      file: blob,
      fileName: "profile-image.webp",
    })
    expect(result.ok).toBe(true)
  })

  it("rejects empty or invalid profile image blob before calling gateway", async () => {
    const uploadSpy = vi.fn()
    const gateway = makeGateway({ uploadProfileImage: uploadSpy })
    const useCase = createUploadProfileImageUseCase(gateway)

    const emptyResult = await useCase.execute({
      file: new Blob([], { type: "image/webp" }),
      fileName: "empty.webp",
    })
    expect(emptyResult.ok).toBe(false)
    if (!emptyResult.ok) {
      expect(emptyResult.error.kind).toBe("invalid_image_type")
    }

    const badTypeResult = await useCase.execute({
      file: new Blob(["gif"], { type: "image/gif" }),
      fileName: "bad.gif",
    })
    expect(badTypeResult.ok).toBe(false)
    if (!badTypeResult.ok) {
      expect(badTypeResult.error.kind).toBe("invalid_image_type")
    }

    const bigResult = await useCase.execute({
      file: new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], {
        type: "image/png",
      }),
      fileName: "big.png",
    })
    expect(bigResult.ok).toBe(false)
    if (!bigResult.ok) {
      expect(bigResult.error.kind).toBe("image_too_large")
    }

    expect(uploadSpy).not.toHaveBeenCalled()
  })

  it("removes profile image via gateway", async () => {
    const removeSpy = vi.fn().mockResolvedValue({ ok: true, value: undefined })
    const gateway = makeGateway({ removeProfileImage: removeSpy })

    const useCase = createRemoveProfileImageUseCase(gateway)
    const result = await useCase.execute()

    expect(removeSpy).toHaveBeenCalledTimes(1)
    expect(result.ok).toBe(true)
  })

  it("exports personal data via gateway", async () => {
    const blob = new Blob(["{}"], { type: "application/json" })
    const gateway = makeGateway({
      exportPersonalData: vi.fn().mockResolvedValue({
        ok: true,
        value: { blob, filename: "export.json" },
      }),
    })

    const useCase = createExportPersonalDataUseCase(gateway)
    const result = await useCase.execute()

    expect(result.ok).toBe(true)
  })

  it("deletes account via gateway and forwards optional currentPassword", async () => {
    const gateway = makeGateway({
      deleteAccount: vi.fn().mockResolvedValue({ ok: true, value: undefined }),
    })

    const useCase = createDeleteAccountUseCase(gateway)
    const result = await useCase.execute({
      currentPassword: "SecretPassword!1",
    })

    expect(gateway.deleteAccount).toHaveBeenCalledWith({
      currentPassword: "SecretPassword!1",
    })
    expect(result.ok).toBe(true)
  })

  it("forwards currentPassword when updating profile email", async () => {
    const gateway = makeGateway({
      updateProfile: vi.fn().mockResolvedValue({
        ok: true,
        value: {
          id: 1,
          email: "new@example.com",
          username: "Alice",
          roles: ["ROLE_USER"],
          registeredAt: "2026-01-01T00:00:00Z",
          isVerified: false,
          emailChanged: true,
        },
      }),
    })

    const useCase = createUpdateProfileUseCase(gateway)
    await useCase.execute({
      username: "Alice",
      email: "new@example.com",
      currentPassword: "SecretPassword!1",
    })

    expect(gateway.updateProfile).toHaveBeenCalledWith({
      username: "Alice",
      email: "new@example.com",
      currentPassword: "SecretPassword!1",
    })
  })
})
