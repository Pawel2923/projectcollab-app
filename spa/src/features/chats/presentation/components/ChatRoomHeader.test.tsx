import { describe, expect, it } from "vitest"
import { renderToString } from "react-dom/server"
import type { UtcIsoString } from "@/shared/datetime"
import type { Chat } from "../../domain/models/chat"
import { ChatRoomHeader } from "./ChatRoomHeader"

function makeChat(overrides: Partial<Chat> = {}): Chat {
  return {
    id: 1,
    iri: "/core-api/chats/1",
    name: "General",
    type: "general",
    organizationId: 7,
    organizationIri: "/core-api/organizations/7",
    chatMembers: [],
    ...overrides,
  }
}

describe("ChatRoomHeader", () => {
  it("renders a rounded-square AppAvatar with the Hash icon for general chats", () => {
    const html = renderToString(
      <ChatRoomHeader chat={makeChat({ type: "general" })} currentUserId={10} />
    )

    expect(html).toContain('data-slot="avatar"')
    expect(html).toContain('data-size="default"')
    expect(html).toContain("rounded-lg")
    expect(html).toContain("lucide-hash")
    expect(html).not.toContain("lucide-users")
  })

  it("renders a rounded-square AppAvatar with the Users icon for group chats", () => {
    const groupChat = makeChat({
      id: 2,
      iri: "/core-api/chats/2",
      name: "Backend Team",
      type: "group",
      chatMembers: [
        {
          id: 1,
          chatIri: "/core-api/chats/2",
          member: { id: 10, email: "me@example.com", username: "CurrentUser" },
          role: "CREATOR",
          joinedAt: "2026-12-03T10:00:00Z" as UtcIsoString,
        },
      ],
    })

    const html = renderToString(
      <ChatRoomHeader chat={groupChat} currentUserId={10} />
    )

    expect(html).toContain('data-slot="avatar"')
    expect(html).toContain('data-size="default"')
    expect(html).toContain('aria-label="Backend Team"')
    expect(html).toContain("rounded-lg")
    expect(html).toContain("lucide-users")
    expect(html).not.toContain("lucide-hash")
  })

  it("renders a circular AppAvatar with participant initials for direct chats", () => {
    const directChat = makeChat({
      id: 3,
      iri: "/core-api/chats/3",
      name: "",
      type: "direct",
      chatMembers: [
        {
          id: 1,
          chatIri: "/core-api/chats/3",
          member: { id: 10, email: "me@example.com", username: "CurrentUser" },
          role: "MEMBER",
          joinedAt: "2026-12-03T10:00:00Z" as UtcIsoString,
        },
        {
          id: 2,
          chatIri: "/core-api/chats/3",
          member: { id: 20, email: "alice@example.com", username: "Alice" },
          role: "MEMBER",
          joinedAt: "2026-12-03T10:00:00Z" as UtcIsoString,
        },
      ],
    })

    const html = renderToString(
      <ChatRoomHeader chat={directChat} currentUserId={10} />
    )

    expect(html).toContain('data-slot="avatar"')
    expect(html).toContain('data-size="default"')
    expect(html).toContain('aria-label="Alice"')
    expect(html).toContain("rounded-full")
  })
})
