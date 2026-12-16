import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import { setAppLocale } from "@/shared/i18n"
import { chatKeys } from "../../application/chat-keys"
import type {
  Chat,
  ChatMessage,
  InitialChatMessagesBatch,
} from "../../domain/models/chat"
import type { ChatMentionResources } from "../../domain/models/chat-mention"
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
}))

vi.mock("@/shared/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/ui")>()
  return {
    ...actual,
    AppAvatar: ({
      initials,
      icon,
      ariaLabel,
    }: {
      initials?: string
      icon?: React.ReactNode
      ariaLabel?: string
    }) => (
      <span data-testid="avatar" aria-label={ariaLabel}>
        {icon ?? initials}
      </span>
    ),
  }
})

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

  it("renders group chat invite button for regular MEMBER participants as well", () => {
    const queryClient = createSeededQueryClient()
    const groupChat: Chat = {
      id: 25,
      iri: "/core-api/chats/25",
      name: "QA Guild",
      type: "group",
      organizationId: 7,
      organizationIri: "/core-api/organizations/7",
      chatMembers: [
        {
          id: 1,
          chatIri: "/core-api/chats/25",
          member: { id: 20, email: "alice@example.com", username: "Alice" },
          role: "CREATOR",
          joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
        },
        {
          id: 2,
          chatIri: "/core-api/chats/25",
          member: { id: 10, email: "me@example.com", username: "CurrentUser" },
          role: "MEMBER",
          joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
        },
      ],
    }

    queryClient.setQueryData(chatKeys.detail(25), groupChat)
    queryClient.setQueryData(chatKeys.messages(25), {
      messages: [],
      remainingOlderMessages: 0,
      oldestLoadedDateIso: "2026-12-03T00:00:00.000Z" as UtcIsoString,
    } satisfies InitialChatMessagesBatch)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ChatConversationView organizationId={7} chatId={25} />
      </QueryClientProvider>
    )

    expect(html).toContain("QA Guild")
    expect(html).toContain(m.chat_invite_member_button())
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

  it("localizes the General chat title and system join/remove messages to the active user language", async () => {
    const queryClient = createSeededQueryClient()
    const generalChatFromPolishDb: Chat = {
      id: 21,
      iri: "/core-api/chats/21",
      name: "Ogólny",
      type: "general",
      organizationId: 7,
      organizationIri: "/core-api/organizations/7",
      chatMembers: [
        {
          id: 1,
          chatIri: "/core-api/chats/21",
          member: { id: 10, email: "me@example.com", username: "CurrentUser" },
          role: "CREATOR",
          joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
        },
      ],
    }

    queryClient.setQueryData(chatKeys.detail(21), generalChatFromPolishDb)
    queryClient.setQueryData(chatKeys.messages(21), {
      messages: [
        makeMessage({
          id: 11,
          chatIri: "/core-api/chats/21",
          content: "@Carol Danvers dołączył(a) do czatu",
          systemMessage: {
            kind: "member_joined",
            targetDisplayName: "Carol Danvers",
          },
        }),
        makeMessage({
          id: 12,
          chatIri: "/core-api/chats/21",
          content: "@Bob Builder został(a) usunięty(a) z czatu",
          systemMessage: {
            kind: "member_removed",
            targetDisplayName: "Bob Builder",
          },
        }),
      ],
      remainingOlderMessages: 0,
      oldestLoadedDateIso: "2026-12-03T00:00:00.000Z" as UtcIsoString,
    } satisfies InitialChatMessagesBatch)

    try {
      await setAppLocale("en")
      const englishHtml = renderToString(
        <QueryClientProvider client={queryClient}>
          <ChatConversationView organizationId={7} chatId={21} />
        </QueryClientProvider>
      )

      expect(englishHtml).toContain("General")
      expect(englishHtml).not.toContain("Ogólny")
      expect(englishHtml).toContain("@Carol Danvers joined the chat")
      expect(englishHtml).toContain("@Bob Builder was removed from the chat")

      await setAppLocale("pl")
      const polishHtml = renderToString(
        <QueryClientProvider client={queryClient}>
          <ChatConversationView organizationId={7} chatId={21} />
        </QueryClientProvider>
      )

      expect(polishHtml).toContain("Ogólny")
      expect(polishHtml).toContain("@Carol Danvers dołączył(a) do czatu")
      expect(polishHtml).toContain("@Bob Builder został(a) usunięty(a) z czatu")
    } finally {
      await setAppLocale("pl")
    }
  })

  it("displays all group chat participants when seeded from organizationChats list cache", () => {
    const queryClient = createSeededQueryClient()
    const groupChat: Chat = {
      id: 28,
      iri: "/core-api/chats/28",
      name: "Backend Guild",
      type: "group",
      organizationId: 7,
      organizationIri: "/core-api/organizations/7",
      chatMembers: [
        {
          id: 1,
          chatIri: "/core-api/chats/28",
          member: { id: 10, email: "me@example.com", username: "CurrentUser" },
          role: "CREATOR",
          joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
        },
        {
          id: 2,
          chatIri: "/core-api/chats/28",
          member: { id: 20, email: "alice@example.com", username: "Alice" },
          role: "MEMBER",
          joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
        },
      ],
    }

    queryClient.setQueryData(chatKeys.organizationChats(7, 10), [groupChat])
    queryClient.setQueryData(chatKeys.messages(28), {
      messages: [],
      remainingOlderMessages: 0,
      oldestLoadedDateIso: "2026-12-03T00:00:00.000Z" as UtcIsoString,
    } satisfies InitialChatMessagesBatch)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ChatConversationView organizationId={7} chatId={28} />
      </QueryClientProvider>
    )

    expect(html).toContain("Backend Guild")
    expect(html).toContain(m.chat_group_members_other({ count: "2" }))
  })

  it("renders resolved @user and #resource mentions inside chat messages", () => {
    const queryClient = createSeededQueryClient()
    const groupChat: Chat = {
      id: 29,
      iri: "/core-api/chats/29",
      name: "Core Devs",
      type: "group",
      organizationId: 7,
      organizationIri: "/core-api/organizations/7",
      chatMembers: [
        {
          id: 1,
          chatIri: "/core-api/chats/29",
          member: { id: 10, email: "me@example.com", username: "CurrentUser" },
          role: "CREATOR",
          joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
        },
        {
          id: 2,
          chatIri: "/core-api/chats/29",
          member: { id: 20, email: "alice@example.com", username: "Alice" },
          role: "MEMBER",
          joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
        },
      ],
    }
    const resources: ChatMentionResources = {
      projects: [{ kind: "project", id: 10, organizationId: 7, name: "API" }],
      issues: [
        {
          kind: "issue",
          id: 101,
          key: "API-42",
          title: "Add mentions",
          projectId: 10,
          projectName: "API",
          organizationId: 7,
        },
      ],
      sprints: [
        {
          kind: "sprint",
          id: 201,
          name: "Sprint 9",
          projectId: 10,
          projectName: "API",
          organizationId: 7,
          startDate: "2026-12-01T00:00:00Z" as UtcIsoString,
          endDate: "2026-12-14T23:59:59Z" as UtcIsoString,
        },
      ],
    }

    queryClient.setQueryData(chatKeys.detail(29), groupChat)
    queryClient.setQueryData(chatKeys.organizationChats(7, 10), [groupChat])
    queryClient.setQueryData(chatKeys.mentionResources(7, null), resources)
    queryClient.setQueryData(chatKeys.messages(29), {
      messages: [
        makeMessage({
          id: 1,
          chatIri: "/core-api/chats/29",
          content:
            "Hey @Alice check #API-42 in #API during #Sprint 9 and #Core Devs",
        }),
      ],
      remainingOlderMessages: 0,
      oldestLoadedDateIso: "2026-12-03T00:00:00.000Z" as UtcIsoString,
    } satisfies InitialChatMessagesBatch)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ChatConversationView organizationId={7} chatId={29} />
      </QueryClientProvider>
    )

    expect(html).toContain('data-mention-kind="user"')
    expect(html).toContain('href="/organizations/7/projects/10/issues/101"')
    expect(html).toContain('href="/organizations/7/projects/10/summary"')
    expect(html).toContain('href="/organizations/7/projects/10/sprints"')
    expect(html).toContain('href="/organizations/7/chats/29"')
  })
})
