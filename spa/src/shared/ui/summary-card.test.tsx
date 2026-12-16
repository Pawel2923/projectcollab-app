import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { SummaryCard } from "./summary-card"

describe("SummaryCard", () => {
  it("renders title, tabular metric value, description, and icon inside a StaticCard", () => {
    const html = renderToString(
      <SummaryCard
        title="Total projects"
        value={12}
        description="Active in workspace"
        icon={<svg data-testid="summary-icon" />}
      />
    )

    expect(html).toContain('data-slot="static-card"')
    expect(html).toContain("bg-transparent")
    expect(html).not.toContain("bg-card")
    expect(html).toContain("Total projects")
    expect(html).toContain("12")
    expect(html).toContain("tabular-nums")
    expect(html).toContain("Active in workspace")
    expect(html).toContain('data-testid="summary-icon"')
    expect(html).toContain('aria-hidden="true"')
  })

  it("renders a loading placeholder instead of the value when isLoading is true", () => {
    const html = renderToString(
      <SummaryCard
        title="Total members"
        value={5}
        description="Across organization"
        isLoading
      />
    )

    expect(html).toContain('aria-busy="true"')
    expect(html).toContain("animate-pulse")
    expect(html).not.toContain(">5<")
    expect(html).toContain("Across organization")
  })

  it("applies destructive styling when tone is destructive", () => {
    const html = renderToString(
      <SummaryCard
        title="Overdue"
        value={3}
        tone="destructive"
        icon={<svg data-testid="alert-icon" />}
      />
    )

    expect(html).toContain("text-destructive")
    expect(html).toContain("Overdue")
    expect(html).toContain("3")
  })
})
