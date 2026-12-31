import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderToString } from "react-dom/server"
import { UserContext, type UserContextType } from "@/features/authentication"
import { I18nProvider, setAppLocale } from "@/shared/i18n"
import { AccountSettingsView } from "./AccountSettingsView"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    ...props
  }: {
    children: React.ReactNode
    to: string
    [key: string]: unknown
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
}))

describe("AccountSettingsView", () => {
  const userContextValue: UserContextType = {
    user: {
      id: 1,
      email: "alice@example.com",
      username: "alice",
      roles: ["ROLE_USER"],
      isVerified: true,
    },
    setUser: () => {},
    isLoading: false,
    isLoggingOut: false,
    logout: async () => {},
  }

  beforeEach(async () => {
    await setAppLocale("en")
  })

  function renderView() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    return renderToString(
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <UserContext.Provider value={userContextValue}>
            <AccountSettingsView />
          </UserContext.Provider>
        </I18nProvider>
      </QueryClientProvider>
    )
  }

  it("renders Account Settings without GDPR or article references and includes all policy links in English", () => {
    const html = renderView()

    expect(html).toContain("Account Settings")
    expect(html).not.toContain("Account &amp; Privacy")
    expect(html).not.toMatch(/\bGDPR\b/i)
    expect(html).not.toMatch(/\bArt\.\s*\d+/i)

    expect(html).toContain('href="/policy/privacy"')
    expect(html).toContain('href="/policy/terms"')
    expect(html).toContain('href="/policy/cookies"')
    expect(html).toContain('href="/policy/accessibility"')
    expect(html).toContain('data-testid="profile-image-dropzone"')
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/)
  })

  it("renders the profile image preview and remove button inside the Profile card form when user has an image", () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <UserContext.Provider
            value={{
              ...userContextValue,
              user: {
                ...userContextValue.user!,
                imageVersion: "abc123",
                imageUrl: "/core-api/users/1/image?v=abc123",
              },
            }}
          >
            <AccountSettingsView />
          </UserContext.Provider>
        </I18nProvider>
      </QueryClientProvider>
    )

    const formStart = html.indexOf("<form")
    const formEnd = html.indexOf("</form>")
    const usernameIndex = html.indexOf('id="account-username"')
    const emailIndex = html.indexOf('id="account-email"')
    const dropzoneIndex = html.indexOf('data-testid="profile-image-dropzone"')
    const imageIndex = html.indexOf('src="/core-api/users/1/image?v=abc123"')

    const usernameInput = html.match(
      /<input[^>]*id="account-username"[^>]*>/
    )?.[0]
    const emailInput = html.match(/<input[^>]*id="account-email"[^>]*>/)?.[0]
    expect(usernameInput).toContain('autoComplete="username"')
    expect(usernameInput).not.toContain("data-1p-ignore")
    expect(emailInput).toContain('autoComplete="email"')
    expect(emailInput).not.toContain("data-1p-ignore")

    expect(formStart).toBeGreaterThan(-1)
    expect(usernameIndex).toBeGreaterThan(formStart)
    expect(emailIndex).toBeGreaterThan(usernameIndex)
    expect(dropzoneIndex).toBeGreaterThan(emailIndex)
    expect(imageIndex).toBeGreaterThan(emailIndex)
    expect(imageIndex).toBeLessThan(formEnd)
    expect(dropzoneIndex).toBeLessThan(formEnd)
    expect(html).toContain("Remove image")
  })

  it("renders Ustawienia konta without RODO or article references in Polish", async () => {
    await setAppLocale("pl")
    const html = renderView()

    expect(html).toContain("Ustawienia konta")
    expect(html).not.toContain("Konto i prywatność")
    expect(html).not.toMatch(/\bRODO\b/i)
    expect(html).not.toMatch(/\bart\.\s*\d+/i)
  })

  it("renders loading state for connected accounts while query is pending instead of empty state", () => {
    const html = renderView()
    expect(html).toContain("Loading connected accounts...")
    expect(html).not.toContain("No external OAuth providers connected.")
  })

  it("renders error alert and retry button when connected accounts query has errored", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, retryOnMount: false } },
    })
    await queryClient
      .fetchQuery({
        queryKey: ["account", "oauth-connections"],
        queryFn: async () => {
          throw new Error("Server error")
        },
      })
      .catch(() => {})

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <UserContext.Provider value={userContextValue}>
            <AccountSettingsView />
          </UserContext.Provider>
        </I18nProvider>
      </QueryClientProvider>
    )

    expect(html).toContain("Could not load connected accounts")
    expect(html).toContain("Retry")
    expect(html).not.toContain("No external OAuth providers connected.")
  })

  it("renders empty state when connected accounts query resolved with zero providers", () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    queryClient.setQueryData(["account", "oauth-connections"], [])

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <UserContext.Provider value={userContextValue}>
            <AccountSettingsView />
          </UserContext.Provider>
        </I18nProvider>
      </QueryClientProvider>
    )

    expect(html).toContain("No external OAuth providers connected.")
  })
})
