import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { organizationKeys } from "../../application/organization-keys"
import { OrganizationOverviewView } from "./OrganizationOverviewView"

vi.mock("@/features/authentication", () => ({
  useUserContext: () => ({
    user: { id: 42, email: "owner@example.com", username: "Owner" },
    isLoading: false,
    refetchUser: vi.fn(),
  }),
}))

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
    ...props
  }: {
    children?: React.ReactNode
    to: string
    params?: Record<string, string>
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

function createSeededQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
    },
  })
}

describe("OrganizationOverviewView", () => {
  it("renders stat cards, recent projects, and recent chats with SPA links for all chat types and resolved direct chat names", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(organizationKeys.recentProjects(7), {
      items: [
        { id: 101, name: "Web Portal", memberCount: 3 },
        { id: 102, name: "Mobile App", memberCount: 1 },
      ],
      totalItems: 5,
    })
    queryClient.setQueryData(organizationKeys.members(7), [
      {
        id: 1,
        organizationId: 7,
        member: { id: 42, email: "owner@example.com", username: "Owner" },
        role: "CREATOR",
        isBlocked: false,
        joinedAt: "2026-10-01T10:00:00Z",
      },
      {
        id: 2,
        organizationId: 7,
        member: { id: 43, email: "member@example.com", username: "Member" },
        role: "MEMBER",
        isBlocked: false,
        joinedAt: "2026-10-02T10:00:00Z",
      },
    ])
    queryClient.setQueryData(organizationKeys.recentChats(7), {
      items: [
        {
          id: 201,
          name: "General",
          type: "general",
          lastMessageAt: "2026-11-28T10:00:00Z",
        },
        {
          id: 202,
          name: "Release Squad",
          type: "group",
        },
        {
          id: 203,
          name: "__dm__:42:43",
          type: "direct",
          participants: [
            { id: 42, email: "owner@example.com", username: "Owner" },
            { id: 43, email: "member@example.com", username: "Member" },
          ],
        },
      ],
      totalItems: 3,
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <OrganizationOverviewView organizationId={7} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.org_overview_title())
    expect(html).toContain("Web Portal")
    expect(html).toContain(
      'data-spa-link="true" href="/organizations/7/projects/101/summary"'
    )
    expect(html).toContain(
      'data-spa-link="true" href="/organizations/7/projects"'
    )
    expect(html).toContain(m.chat_general_default_name())
    expect(html).toContain("Release Squad")
    expect(html).toContain("Member")
    expect(html).not.toContain("__dm__:42:43")
    expect(html).toContain('data-spa-link="true" href="/organizations/7/chats"')
    expect(html).toContain(
      'data-spa-link="true" href="/organizations/7/chats/201"'
    )
    expect(html).toContain(
      'data-spa-link="true" href="/organizations/7/chats/202"'
    )
    expect(html).toContain(
      'data-spa-link="true" href="/organizations/7/chats/203"'
    )
    expect(html).toContain(m.org_overview_chat_type_general())
    expect(html).toContain(m.org_overview_chat_type_group())
    expect(html).toContain(m.org_overview_chat_type_direct())
    expect(html).toContain('dateTime="2026-11-28T10:00:00Z"')
  })

  it("renders empty states when there are no recent projects or chats", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(organizationKeys.recentProjects(7), {
      items: [],
      totalItems: 0,
    })
    queryClient.setQueryData(organizationKeys.members(7), [])
    queryClient.setQueryData(organizationKeys.recentChats(7), {
      items: [],
      totalItems: 0,
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <OrganizationOverviewView organizationId={7} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.org_overview_no_projects())
    expect(html).toContain(m.org_overview_no_chats())
  })
})
