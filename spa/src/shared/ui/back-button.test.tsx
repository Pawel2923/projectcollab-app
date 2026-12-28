import * as React from "react"
import { describe, expect, it, vi } from "vitest"
import { renderToString } from "react-dom/server"
import { TooltipProvider } from "./tooltip"
import { BackButton } from "./back-button"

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
    <a data-router-link="true" href={to} {...props}>
      {children}
    </a>
  ),
}))

describe("BackButton", () => {
  function renderBackButton(href: string) {
    return renderToString(
      <TooltipProvider>
        <BackButton href={href} label="Back" />
      </TooltipProvider>
    )
  }

  it("renders a router link for safe internal paths", () => {
    const html = renderBackButton("/account")
    expect(html).toContain('data-router-link="true"')
    expect(html).toContain('href="/account"')
  })

  it("falls back to root path for external, protocol-relative, backslash, or scheme URLs", () => {
    const unsafeHrefs = [
      "https://evil.example",
      "http://evil.example",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "/account\nSet-Cookie:x=1",
    ]

    for (const unsafeHref of unsafeHrefs) {
      const html = renderBackButton(unsafeHref)
      expect(html).toContain('data-router-link="true"')
      expect(html).toContain('href="/"')
      expect(html).not.toContain("evil.example")
      expect(html).not.toContain("javascript:")
    }
  })
})
