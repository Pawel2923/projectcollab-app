import * as React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderToString } from "react-dom/server"
import { I18nProvider, setAppLocale } from "@/shared/i18n"
import { ThemeProvider } from "@/shared/theme"
import { LandingView } from "./LandingView"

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
}))

describe("LandingView", () => {
  beforeEach(async () => {
    await setAppLocale("en")
  })

  it("renders all policy links in the public landing footer", () => {
    const html = renderToString(
      <ThemeProvider>
        <I18nProvider>
          <LandingView />
        </I18nProvider>
      </ThemeProvider>
    )

    expect(html).toContain('href="/policy/privacy"')
    expect(html).toContain('href="/policy/terms"')
    expect(html).toContain('href="/policy/cookies"')
    expect(html).toContain('href="/policy/accessibility"')
  })
})
