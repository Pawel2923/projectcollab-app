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
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/)
  })

  it("renders Ustawienia konta without RODO or article references in Polish", async () => {
    await setAppLocale("pl")
    const html = renderView()

    expect(html).toContain("Ustawienia konta")
    expect(html).not.toContain("Konto i prywatność")
    expect(html).not.toMatch(/\bRODO\b/i)
    expect(html).not.toMatch(/\bart\.\s*\d+/i)
  })
})
