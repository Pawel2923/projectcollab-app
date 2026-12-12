import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    activeOptions,
    activeProps: _activeProps,
    inactiveProps: _inactiveProps,
    children,
    ...props
  }: {
    to: string
    params?: Record<string, string>
    activeOptions?: { exact?: boolean }
    activeProps?: unknown
    inactiveProps?: unknown
    children?: React.ReactNode
    [key: string]: unknown
  }) => {
    const href = to.replace(
      /\$(\w+)/g,
      (_, key: string) => params?.[key] ?? `$${key}`
    )
    return (
      <a
        href={href}
        data-exact={activeOptions?.exact ? "true" : "false"}
        {...props}
      >
        {children}
      </a>
    )
  },
}))

import { ProjectSummaryLayout } from "./ProjectSummaryLayout"

describe("ProjectSummaryLayout", () => {
  it("renders summary header, path-based tabs for review, gantt, and reports, and child content", () => {
    const html = renderToString(
      <ProjectSummaryLayout organizationId={5} projectId={11}>
        <div data-testid="tab-body">Tab Body</div>
      </ProjectSummaryLayout>
    )

    expect(html).toContain(m.project_overview_title())
    expect(html).toContain(m.project_summary_tab_review())
    expect(html).toContain(m.project_summary_tab_gantt())
    expect(html).toContain(m.project_summary_tab_reports())
    expect(html).toContain(
      'href="/organizations/5/projects/11/summary" data-exact="true"'
    )
    expect(html).toContain('href="/organizations/5/projects/11/summary/gantt"')
    expect(html).toContain(
      'href="/organizations/5/projects/11/summary/reports"'
    )
    expect(html).toContain("Tab Body")
  })
})
