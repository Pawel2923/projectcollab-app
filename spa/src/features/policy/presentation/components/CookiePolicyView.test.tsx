import * as React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderToString } from "react-dom/server"
import { I18nProvider, setAppLocale } from "@/shared/i18n"
import { TooltipProvider } from "@/shared/ui"
import { CookiePolicyView } from "./CookiePolicyView"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    ...props
  }: {
    children?: React.ReactNode
    to: string
    [key: string]: unknown
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}))

describe("CookiePolicyView", () => {
  beforeEach(async () => {
    await setAppLocale("en")
  })

  function renderView(referer?: string) {
    return renderToString(
      <I18nProvider>
        <TooltipProvider>
          <CookiePolicyView referer={referer} />
        </TooltipProvider>
      </I18nProvider>
    )
  }

  it("documents __Secure-mercure_access_token and accurate cookie durations in English", () => {
    const html = renderView("/account")

    expect(html).toContain("__Secure-mercure_access_token")
    expect(html).not.toContain("mercureAuthorization")
    expect(html).toContain("15 minutes")
    expect(html).toContain("14 days")
    expect(html).toContain("10 minutes")
    expect(html).toContain('href="/account"')
  })

  it("localizes storage and duration labels in Polish and sanitizes unsafe referer", async () => {
    await setAppLocale("pl")
    const html = renderView("https://evil.example/phish")

    expect(html).toContain("__Secure-mercure_access_token")
    expect(html).toContain("Plik cookie HttpOnly (Secure, SameSite=Lax)")
    expect(html).toContain("15 minut")
    expect(html).toContain("14 dni")
    expect(html).toContain("Do wyczyszczenia")
    expect(html).toContain('href="/"')
    expect(html).not.toContain("evil.example")
  })
})
