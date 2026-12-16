import * as React from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import type { Chat } from "../../domain/models/chat"
import { ChatParticipantsDialog } from "./ChatParticipantsDialog"

vi.mock("@base-ui/react/dialog", () => ({
  Dialog: {
    Root: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Trigger: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Portal: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Backdrop: (props: React.ComponentProps<"div">) => <div {...props} />,
    Popup: (props: React.ComponentProps<"div">) => <div {...props} />,
    Close: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Title: (props: React.ComponentProps<"h2">) => <h2 {...props} />,
    Description: (props: React.ComponentProps<"p">) => <p {...props} />,
  },
}))

const sampleGroupChat: Chat = {
  id: 22,
  iri: "/core-api/chats/22",
  name: "Core Devs",
  type: "group",
  organizationId: 1,
  organizationIri: "/core-api/organizations/1",
  chatMembers: [
    {
      id: 101,
      chatIri: "/core-api/chats/22",
      member: { id: 10, email: "creator@example.com", username: "CreatorUser" },
      role: "CREATOR",
      joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
    },
    {
      id: 102,
      chatIri: "/core-api/chats/22",
      member: { id: 20, email: "bob@example.com", username: "Bob Builder" },
      role: "MEMBER",
      joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
    },
  ],
}

describe("ChatParticipantsDialog", () => {
  it("shows remove action for non-creator participants when viewed by the group chat CREATOR", () => {
    const html = renderToString(
      <ChatParticipantsDialog
        open
        onOpenChange={vi.fn()}
        chat={sampleGroupChat}
        currentUserId={10}
        onRequestRemoveMember={vi.fn()}
      />
    )

    expect(html).toContain("CreatorUser")
    expect(html).toContain(m.chat_participants_creator_badge())
    expect(html).toContain(
      m.chat_remove_member_aria_label({ member: "Bob Builder" })
    )
    expect(html).not.toContain(
      m.chat_remove_member_aria_label({ member: "CreatorUser" })
    )
  })

  it("hides remove actions when viewed by a non-creator participant", () => {
    const html = renderToString(
      <ChatParticipantsDialog
        open
        onOpenChange={vi.fn()}
        chat={sampleGroupChat}
        currentUserId={20}
        onRequestRemoveMember={vi.fn()}
      />
    )

    expect(html).toContain("CreatorUser")
    expect(html).toContain("Bob Builder")
    expect(html).not.toContain(
      m.chat_remove_member_aria_label({ member: "Bob Builder" })
    )
    expect(html).not.toContain(
      m.chat_remove_member_aria_label({ member: "CreatorUser" })
    )
  })
})
