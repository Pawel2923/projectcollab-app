import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import { chatKeys } from "../../application/chat-keys"
import type {
  Chat,
  ChatMessage,
  InitialChatMessagesBatch,
} from "../../domain/models/chat"
import { ChatConversationView } from "./ChatConversationView"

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
  useUserContext: () => ({
    user: { id: 10, email: "me@example.com", username: "CurrentUser" },
    isLoading: false,
    refetchUser: vi.fn(),
  }),
  generateUserInitials: (user: { username?: string; email?: string }) =>
    (user.username || user.email || "?").slice(0, 2).toUpperCase(),
  getUserDisplayName: (user: { username?: string; email?: string } | null) =>
    user?.username || user?.email || "",
  Avatar: ({
    initials,
    ariaLabel,
  }: {
    initials: string
    ariaLabel?: string
  }) => (
    <span data-testid="avatar" aria-label={ariaLabel}>
      {initials}
    </span>
  ),
}))

vi.mock("@/shared/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/api")>()
  return {
    ...actual,
    useMercureSubscription: vi.fn(),
  }
})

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

function makeMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  const id = overrides.id ?? 1
  return {
    id,
    iri: `/core-api/messages/${id}`,
    chatIri: "/core-api/chats/22",
    content: `Message ${id}`,
    sender: { id: 10, email: "me@example.com", username: "CurrentUser" },
    createdAt: "2026-12-03T10:00:00Z" as UtcIsoString,
    updatedAt: null,
    isDeleted: false,
    parentIri: null,
    ...overrides,
  }
}

describe("ChatConversationView", () => {
  it("renders group chat header with invite button for CREATOR and displays edited badge on edited messages", () => {
    const queryClient = createSeededQueryClient()
    const groupChat: Chat = {
      id: 22,
      iri: "/core-api/chats/22",
      name: "Core Devs",
      type: "group",
      organizationId: 7,
      organizationIri: "/core-api/organizations/7",
      chatMembers: [
        {
          id: 1,
          chatIri: "/core-api/chats/22",
          member: { id: 10, email: "me@example.com", username: "CurrentUser" },
          role: "CREATOR",
          joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
        },
        {
          id: 2,
          chatIri: "/core-api/chats/22",
          member: { id: 20, email: "alice@example.com", username: "Alice" },
          role: "MEMBER",
          joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
        },
      ],
    }

    queryClient.setQueryData(chatKeys.detail(22), groupChat)
    queryClient.setQueryData(chatKeys.messages(22), {
      messages: [
        makeMessage({
          id: 1,
          content: "Updated deployment plan",
          updatedAt: "2026-12-03T10:05:00Z" as UtcIsoString,
        }),
      ],
      remainingOlderMessages: 0,
      oldestLoadedDateIso: "2026-12-03T00:00:00.000Z" as UtcIsoString,
    } satisfies InitialChatMessagesBatch)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ChatConversationView organizationId={7} chatId={22} />
      </QueryClientProvider>
    )

    expect(html).toContain("Core Devs")
    expect(html).toContain(m.chat_invite_member_button())
    expect(html).toContain("Updated deployment plan")
    expect(html).toContain(`(${m.chat_message_edited()})`)
  })

  it("hides the invite button on direct chats and displays the other participant's name", () => {
    const queryClient = createSeededQueryClient()
    const directChat: Chat = {
      id: 30,
      iri: "/core-api/chats/30",
      name: "__dm__:10:20",
      type: "direct",
      organizationId: 7,
      organizationIri: "/core-api/organizations/7",
      chatMembers: [
        {
          id: 1,
          chatIri: "/core-api/chats/30",
          member: { id: 10, email: "me@example.com", username: "CurrentUser" },
          role: "CREATOR",
          joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
        },
        {
          id: 2,
          chatIri: "/core-api/chats/30",
          member: { id: 20, email: "alice@example.com", username: "Alice" },
          role: "MEMBER",
          joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
        },
      ],
    }

    queryClient.setQueryData(chatKeys.detail(30), directChat)
    queryClient.setQueryData(chatKeys.messages(30), {
      messages: [],
      remainingOlderMessages: 0,
      oldestLoadedDateIso: "2026-12-03T00:00:00.000Z" as UtcIsoString,
    } satisfies InitialChatMessagesBatch)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ChatConversationView organizationId={7} chatId={30} />
      </QueryClientProvider>
    )

    expect(html).toContain("Alice")
    expect(html).toContain("alice@example.com")
    expect(html).not.toContain("__dm__:10:20")
    expect(html).not.toContain(m.chat_invite_member_button())
  })
})
