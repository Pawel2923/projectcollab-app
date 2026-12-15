import * as React from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import {
  InteractiveCard,
  InteractiveCardAction,
  InteractiveCardContent,
  InteractiveCardHeader,
  InteractiveCardLink,
} from "./interactive-card"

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

describe("InteractiveCard", () => {
  it("renders stretched link overlay, non-blocking header/content, and interactive action layer", () => {
    const html = renderToString(
      <InteractiveCard className="h-full">
        <InteractiveCardLink to="/organizations" aria-label="Open card" />
        <InteractiveCardHeader>
          <span>Title</span>
          <InteractiveCardAction>
            <button type="button">Menu</button>
          </InteractiveCardAction>
        </InteractiveCardHeader>
        <InteractiveCardContent>
          <span>Body</span>
        </InteractiveCardContent>
      </InteractiveCard>
    )

    expect(html).toContain("hover:bg-hover")
    expect(html).toContain("h-full")
    expect(html).toContain('aria-label="Open card"')
    expect(html).toContain("absolute inset-0 z-10 rounded-xl")
    expect(html).toContain("pointer-events-none relative")
    expect(html).toContain("pointer-events-auto relative z-20")
  })
})
