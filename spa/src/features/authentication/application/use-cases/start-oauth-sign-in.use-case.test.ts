import { describe, it, expect, vi, beforeEach } from "vitest"
import { StartOAuthSignInUseCase } from "./start-oauth-sign-in.use-case"
import { isOAuthProvider } from "../../domain/models/oauth"
import type { AuthGatewayPort } from "../../domain/ports/auth-gateway.port"

describe("StartOAuthSignInUseCase", () => {
  let mockGateway: {
    startOAuthSignIn: ReturnType<typeof vi.fn>
  }

  beforeEach(() => {
    mockGateway = {
      startOAuthSignIn: vi.fn(),
    }
  })

  it("validates supported OAuth provider identifiers", () => {
    expect(isOAuthProvider("google")).toBe(true)
    expect(isOAuthProvider("microsoft-entra-id")).toBe(true)
    expect(isOAuthProvider("github")).toBe(false)
    expect(isOAuthProvider(null)).toBe(false)
  })

  it("initiates Google OAuth sign-in with default signin origin and omits default redirectUrl", () => {
    const useCase = new StartOAuthSignInUseCase(
      mockGateway as unknown as AuthGatewayPort
    )

    useCase.execute({ provider: "google" })

    expect(mockGateway.startOAuthSignIn).toHaveBeenCalledWith({
      provider: "google",
      origin: "signin",
      redirectUrl: undefined,
    })
  })

  it("preserves valid deep-link redirectUrl and signup origin", () => {
    const useCase = new StartOAuthSignInUseCase(
      mockGateway as unknown as AuthGatewayPort
    )

    useCase.execute({
      provider: "google",
      origin: "signup",
      redirectUrl: "/organizations/join/abc123",
    })

    expect(mockGateway.startOAuthSignIn).toHaveBeenCalledWith({
      provider: "google",
      origin: "signup",
      redirectUrl: "/organizations/join/abc123",
    })

    useCase.execute({
      provider: "microsoft-entra-id",
      origin: "signin",
      redirectUrl: "/organizations/5/projects/9",
    })

    expect(mockGateway.startOAuthSignIn).toHaveBeenLastCalledWith({
      provider: "microsoft-entra-id",
      origin: "signin",
      redirectUrl: "/organizations/5/projects/9",
    })
  })

  it("sanitizes unsafe external or auth-loop redirectUrl values", () => {
    const useCase = new StartOAuthSignInUseCase(
      mockGateway as unknown as AuthGatewayPort
    )

    useCase.execute({
      provider: "microsoft-entra-id",
      origin: "signin",
      redirectUrl: "//evil.example/phish",
    })

    expect(mockGateway.startOAuthSignIn).toHaveBeenCalledWith({
      provider: "microsoft-entra-id",
      origin: "signin",
      redirectUrl: undefined,
    })

    useCase.execute({
      provider: "google",
      origin: "signin",
      redirectUrl: "/signin",
    })

    expect(mockGateway.startOAuthSignIn).toHaveBeenLastCalledWith({
      provider: "google",
      origin: "signin",
      redirectUrl: undefined,
    })
  })
})
