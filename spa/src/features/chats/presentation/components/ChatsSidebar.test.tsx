import * as React from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import type { Chat } from "../../domain/models/chat"
import { ChatsSidebar } from "./ChatsSidebar"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
  }: {
    children?: React.ReactNode
    to: string
    params?: Record<string, string>
  }) => {
    const resolvedHref = params
      ? Object.entries(params).reduce(
          (href, [key, value]) => href.replace(`$${key}`, value),
          to
        )
      : to
    return <a href={resolvedHref}>{children}</a>
  },
}))

vi.mock("@/features/authentication", () => ({
  generateUserInitials: (user: { username?: string; email?: string }) =>
    (user.username || user.email || "?").slice(0, 2).toUpperCase(),
}))

vi.mock("@/shared/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/ui")>()
  return {
    ...actual,
    AppAvatar: ({ initials }: { initials: string }) => (
      <span data-testid="avatar">{initials}</span>
    ),
  }
})

describe("ChatsSidebar", () => {
  it("renders General, Direct messages (with participant display name), and Group chats sections", () => {
    const chats: Chat[] = [
      {
        id: 1,
        iri: "/core-api/chats/1",
        name: "General",
        type: "general",
        organizationId: 7,
        organizationIri: "/core-api/organizations/7",
        chatMembers: [],
      },
      {
        id: 2,
        iri: "/core-api/chats/2",
        name: "__dm__:10:20",
        type: "direct",
        organizationId: 7,
        organizationIri: "/core-api/organizations/7",
        chatMembers: [
          {
            id: 101,
            chatIri: "/core-api/chats/2",
            member: { id: 10, email: "me@example.com", username: "Me" },
            role: "CREATOR",
            joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
          },
          {
            id: 102,
            chatIri: "/core-api/chats/2",
            member: {
              id: 20,
              email: "bob@example.com",
              username: "Bob Builder",
            },
            role: "MEMBER",
            joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
          },
        ],
      },
      {
        id: 3,
        iri: "/core-api/chats/3",
        name: "Frontend Squad",
        type: "group",
        organizationId: 7,
        organizationIri: "/core-api/organizations/7",
        chatMembers: [],
      },
    ]

    const html = renderToString(
      <ChatsSidebar
        organizationId={7}
        currentUserId={10}
        chats={chats}
        onOpenCreateChat={vi.fn()}
      />
    )

    const searchInput = html.match(/<input[^>]*type="search"[^>]*>/)?.[0]
    expect(searchInput).toBeDefined()
    expect(searchInput).toContain('autoComplete="off"')
    expect(searchInput).toContain('data-1p-ignore="true"')
    expect(html).toContain(m.chat_sidebar_section_general())
    expect(html).toContain(m.chat_sidebar_section_direct())
    expect(html).toContain(m.chat_sidebar_section_group())
    expect(html).toContain(m.chat_general_default_name())
    expect(html).toContain("Bob Builder")
    expect(html).not.toContain("__dm__:10:20")
    expect(html).toContain("Frontend Squad")
    expect(html).toContain('href="/organizations/7/chats/1"')
    expect(html).toContain('href="/organizations/7/chats/2"')
    expect(html).toContain('href="/organizations/7/chats/3"')
  })

  it("renders optional headerTrailingAction inline in the header row", () => {
    const html = renderToString(
      <ChatsSidebar
        organizationId={7}
        currentUserId={10}
        chats={[]}
        headerTrailingAction={<button type="button">Close drawer</button>}
        onOpenCreateChat={vi.fn()}
      />
    )

    expect(html).toContain("Close drawer")
  })
})
