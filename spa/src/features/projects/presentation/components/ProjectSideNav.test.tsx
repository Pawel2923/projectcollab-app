import * as React from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { ProjectSideNav } from "./ProjectSideNav"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
    activeProps: _activeProps,
    inactiveProps: _inactiveProps,
    ...props
  }: {
    children?: React.ReactNode
    to: string
    params?: Record<string, string>
    activeProps?: Record<string, unknown>
    inactiveProps?: Record<string, unknown>
    [key: string]: unknown
  }) => {
    const resolvedHref = params
      ? Object.entries(params).reduce(
          (href, [key, value]) => href.replace(`$${key}`, value),
          to
        )
      : to
    return (
      <a data-spa-link="true" href={resolvedHref} {...props}>
        {children}
      </a>
    )
  },
}))

describe("ProjectSideNav", () => {
  it("renders SPA links for All projects, Summary, Kanban, List, and Sprints, and hides Settings when canManage is false", () => {
    const html = renderToString(
      <ProjectSideNav
        organizationId={5}
        projectId={11}
        projectName="Web Platform"
        canManage={false}
      />
    )

    expect(html).toContain("Web Platform")
    expect(html).toContain("WP")
    expect(
      html.match(/data-spa-link="true" href="\/organizations\/5\/projects"/g)
    ).toHaveLength(2)
    expect(
      html.match(
        /data-spa-link="true" href="\/organizations\/5\/projects\/11\/summary"/g
      )
    ).toHaveLength(2)
    expect(
      html.match(
        /data-spa-link="true" href="\/organizations\/5\/projects\/11\/table"/g
      )
    ).toHaveLength(2)
    expect(
      html.match(
        /data-spa-link="true" href="\/organizations\/5\/projects\/11\/list"/g
      )
    ).toHaveLength(2)
    expect(
      html.match(
        /data-spa-link="true" href="\/organizations\/5\/projects\/11\/sprints"/g
      )
    ).toHaveLength(2)
    expect(html).not.toContain('href="/organizations/5/projects/11/settings"')
    expect(html).not.toContain(m.project_nav_settings())
  })

  it("renders SPA Settings links in mobile and desktop nav when canManage is true", () => {
    const html = renderToString(
      <ProjectSideNav
        organizationId={5}
        projectId={11}
        projectName="Web Platform"
        canManage
      />
    )

    expect(
      html.match(
        /data-spa-link="true" href="\/organizations\/5\/projects\/11\/settings"/g
      )
    ).toHaveLength(2)
    expect(html).toContain(m.project_nav_settings())
  })

  it("renders the project image in mobile and desktop nav when projectImageUrl is provided", () => {
    const html = renderToString(
      <ProjectSideNav
        organizationId={5}
        projectId={11}
        projectName="Web Platform"
        projectImageUrl="/core-api/projects/11/image?v=abc123"
        canManage
      />
    )

    expect(
      html.match(/src="\/core-api\/projects\/11\/image\?v=abc123"/g)
    ).toHaveLength(2)
  })
})
