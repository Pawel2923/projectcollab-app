import type * as React from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { TooltipProvider } from "@/shared/ui"
import type { ChatMentionCatalog } from "../../domain/models/chat-mention"
import { MessageContent } from "./MessageContent"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
    ...rest
  }: {
    children?: React.ReactNode
    to: string
    params?: Record<string, string>
    className?: string
  }) => {
    const resolvedHref = params
      ? Object.entries(params).reduce(
          (href, [key, value]) => href.replace(`$${key}`, value),
          to
        )
      : to
    return (
      <a href={resolvedHref} data-spa-link="true" {...rest}>
        {children}
      </a>
    )
  },
}))

const sampleCatalog: ChatMentionCatalog = {
  users: [
    {
      kind: "user",
      id: 7,
      email: "alice@example.com",
      username: "Alice",
      handle: "Alice",
    },
  ],
  projects: [{ kind: "project", id: 10, organizationId: 1, name: "Platform" }],
  issues: [
    {
      kind: "issue",
      id: 101,
      key: "PLAT-12",
      title: "Fix reconnect",
      projectId: 10,
      projectName: "Platform",
      organizationId: 1,
    },
  ],
  sprints: [
    {
      kind: "sprint",
      id: 201,
      name: "Sprint 1",
      projectId: 10,
      projectName: "Platform",
      organizationId: 1,
      startDate: "2026-12-01T00:00:00Z" as UtcIsoString,
      endDate: "2026-12-14T23:59:59Z" as UtcIsoString,
    },
  ],
  chats: [
    {
      kind: "chat",
      id: 22,
      organizationId: 1,
      name: "Core Devs",
      displayName: "Core Devs",
      chatType: "group",
    },
  ],
}

describe("MessageContent", () => {
  it("renders @user, #chat (SPA Link), #project, #issue, and #sprint mentions with appropriate destinations", () => {
    const html = renderToString(
      <TooltipProvider>
        <MessageContent
          content="Hi @Alice, see #Core Devs, #Platform, #PLAT-12, and #Sprint 1!"
          mentionCatalog={sampleCatalog}
        />
      </TooltipProvider>
    )

    expect(html).toContain('data-mention-kind="user"')
    expect(html).toContain("@Alice")
    expect(html).toContain('href="/organizations/1/chats/22"')
    expect(html).toContain(
      'href="/organizations/1/projects/10/summary" data-spa-link="true"'
    )
    expect(html).toContain('href="/organizations/1/projects/10/issues/101"')
    expect(html).toContain('href="/organizations/1/projects/10/sprints"')
  })

  it("renders high-contrast outgoing mention styles when isOwnMessage is true", () => {
    const html = renderToString(
      <TooltipProvider>
        <MessageContent
          content="Ping @Alice"
          mentionCatalog={sampleCatalog}
          isOwnMessage
        />
      </TooltipProvider>
    )

    expect(html).toContain("bg-primary-foreground/20")
    expect(html).toContain("@Alice")
  })

  it("renders readable light and dark mode styles for incoming mentions", () => {
    const html = renderToString(
      <TooltipProvider>
        <MessageContent
          content="Ping @Alice"
          mentionCatalog={sampleCatalog}
          isOwnMessage={false}
        />
      </TooltipProvider>
    )

    expect(html).toContain("text-dark-primary")
    expect(html).not.toContain("dark:text-primary-foreground")
  })
})
