import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { CardContent, CardHeader, CardTitle } from "./card"
import { StaticCard } from "./static-card"

describe("StaticCard", () => {
  it("renders a border-only container without bg-card or hover fill", () => {
    const html = renderToString(
      <StaticCard className="h-full" aria-label="Read-only summary">
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <CardContent>Details</CardContent>
      </StaticCard>
    )

    expect(html).toContain('data-slot="static-card"')
    expect(html).toContain("rounded-xl")
    expect(html).toContain("border")
    expect(html).toContain("bg-transparent")
    expect(html).toContain("text-foreground")
    expect(html).toContain("h-full")
    expect(html).toContain('aria-label="Read-only summary"')
    expect(html).not.toContain("bg-card")
    expect(html).not.toContain("hover:bg-hover")
  })
})
