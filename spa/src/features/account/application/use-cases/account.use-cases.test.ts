import { describe, expect, it, vi } from "vitest"
import type { AccountGateway } from "../../domain/ports/account-gateway"
import {
  createDeleteAccountUseCase,
  createExportPersonalDataUseCase,
  createUpdateProfileUseCase,
} from "./account.use-cases"

function makeGateway(overrides: Partial<AccountGateway> = {}): AccountGateway {
  return {
    updateProfile: vi.fn(),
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

  it("deletes account via gateway", async () => {
    const gateway = makeGateway({
      deleteAccount: vi.fn().mockResolvedValue({ ok: true, value: undefined }),
    })

    const useCase = createDeleteAccountUseCase(gateway)
    const result = await useCase.execute()

    expect(gateway.deleteAccount).toHaveBeenCalledTimes(1)
    expect(result.ok).toBe(true)
  })
})
