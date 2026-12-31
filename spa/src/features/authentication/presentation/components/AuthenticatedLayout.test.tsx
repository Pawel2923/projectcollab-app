import * as React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderToString } from "react-dom/server"
import { m } from "@/paraglide/messages"
import { I18nProvider, setAppLocale } from "@/shared/i18n"
import { ThemeProvider } from "@/shared/theme"
import type { User } from "../../domain/models/user"
import { UserContext, type UserContextType } from "../context/UserContext"
import { AuthenticatedLayout } from "./AuthenticatedLayout"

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
  Outlet: () => <div data-testid="authenticated-outlet">Dashboard Content</div>,
  useNavigate: () => vi.fn(),
}))

describe("AuthenticatedLayout", () => {
  const user: User = {
    id: 1,
    email: "alice@example.com",
    username: "alice",
    roles: ["ROLE_USER"],
    isVerified: true,
  }

  const userContextValue: UserContextType = {
    user,
    setUser: () => {},
    isLoading: false,
    isLoggingOut: false,
    logout: async () => {},
  }

  beforeEach(async () => {
    await setAppLocale("pl")
  })

  it("does not render the welcome greeting in the dashboard top navigation in Polish or English", async () => {
    const polishHtml = renderToString(
      <ThemeProvider>
        <I18nProvider>
          <UserContext.Provider value={userContextValue}>
            <AuthenticatedLayout />
          </UserContext.Provider>
        </I18nProvider>
      </ThemeProvider>
    )

    expect(polishHtml).not.toContain("Cześć alice")
    expect(polishHtml).toContain('href="/organizations"')
    expect(polishHtml).toContain(
      `aria-label="${m.user_settings_avatar_aria_label({ email: user.email })}"`
    )
    expect(polishHtml).toContain("Dashboard Content")
    expect(polishHtml).not.toContain("<footer")

    await setAppLocale("en")

    const englishHtml = renderToString(
      <ThemeProvider>
        <I18nProvider>
          <UserContext.Provider value={userContextValue}>
            <AuthenticatedLayout />
          </UserContext.Provider>
        </I18nProvider>
      </ThemeProvider>
    )

    expect(englishHtml).not.toContain("Hi alice")
    expect(englishHtml).not.toContain("Cześć alice")
    expect(englishHtml).toContain(
      `aria-label="${m.user_settings_avatar_aria_label({ email: user.email })}"`
    )
  })

  it("does not render protected dashboard content when authenticated user is unverified", () => {
    const html = renderToString(
      <ThemeProvider>
        <I18nProvider>
          <UserContext.Provider
            value={{
              ...userContextValue,
              user: {
                ...user,
                isVerified: false,
              },
            }}
          >
            <AuthenticatedLayout />
          </UserContext.Provider>
        </I18nProvider>
      </ThemeProvider>
    )

    expect(html).not.toContain("Dashboard Content")
  })
})
