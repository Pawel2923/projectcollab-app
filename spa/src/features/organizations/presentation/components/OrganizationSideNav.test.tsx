import * as React from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { OrganizationSideNav } from "./OrganizationSideNav"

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
      <a href={resolvedHref} {...props}>
        {children}
      </a>
    )
  },
}))

describe("OrganizationSideNav", () => {
  it("shows Members in both mobile and desktop navigation when canManage is false, while hiding Settings", () => {
    const html = renderToString(
      <OrganizationSideNav
        organizationId={5}
        organizationName="Acme Engineering"
        canManage={false}
      />
    )

    const projectsMatches = html.match(/href="\/organizations\/5\/projects"/g)
    const chatsMatches = html.match(/href="\/organizations\/5\/chats"/g)
    const membersMatches = html.match(/href="\/organizations\/5\/members"/g)
    expect(projectsMatches).toHaveLength(2)
    expect(chatsMatches).toHaveLength(2)
    expect(membersMatches).toHaveLength(2)
    expect(html).toContain(m.org_nav_projects())
    expect(html).toContain(m.org_nav_chats())
    expect(html).toContain(m.org_nav_members())
    expect(html).not.toContain('href="/organizations/5/settings"')
    expect(html).not.toContain(m.org_nav_settings())
  })

  it("shows both Members and Settings in mobile and desktop navigation when canManage is true", () => {
    const html = renderToString(
      <OrganizationSideNav
        organizationId={5}
        organizationName="Acme Engineering"
        canManage
      />
    )

    const chatsMatches = html.match(/href="\/organizations\/5\/chats"/g)
    const membersMatches = html.match(/href="\/organizations\/5\/members"/g)
    const settingsMatches = html.match(/href="\/organizations\/5\/settings"/g)
    expect(chatsMatches).toHaveLength(2)
    expect(membersMatches).toHaveLength(2)
    expect(settingsMatches).toHaveLength(2)
    expect(html).toContain(m.org_nav_chats())
    expect(html).toContain(m.org_nav_members())
    expect(html).toContain(m.org_nav_settings())
  })
})
