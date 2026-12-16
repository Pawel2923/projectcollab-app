import type * as React from "react"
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
import type { ChatMentionResources } from "../../domain/models/chat-mention"
import { GeneralChatView } from "./GeneralChatView"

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
      <a href={resolvedHref} {...rest}>
        {children}
      </a>
    )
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

const sampleGeneralChat: Chat = {
  id: 55,
  iri: "/core-api/chats/55",
  name: "General",
  type: "general",
  organizationId: 7,
  organizationIri: "/core-api/organizations/7",
  chatMembers: [],
}

function makeMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  const id = overrides.id ?? 1
  return {
    id,
    iri: `/core-api/messages/${id}`,
    chatIri: "/core-api/chats/55",
    content: `Message ${id}`,
    sender: { id: 20, email: "alice@example.com", username: "Alice" },
    createdAt: "2026-12-03T10:00:00Z" as UtcIsoString,
    updatedAt: null,
    isDeleted: false,
    parentIri: null,
    ...overrides,
  }
}

describe("GeneralChatView", () => {
  it("renders the empty/not-found state when no general chat exists", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(chatKeys.generalChat(7, 10), null)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <GeneralChatView organizationId={7} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.chat_empty_not_found_title())
    expect(html).toContain(m.chat_empty_not_found_description())
  })

  it("renders messages with sender grouping, reply indicators, deleted placeholder, and hides the load older button when remainingOlderMessages is 0", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(chatKeys.generalChat(7, 10), sampleGeneralChat)

    const firstMsg = makeMessage({
      id: 1,
      content: "Welcome everyone",
      sender: { id: 20, email: "alice@example.com", username: "Alice" },
      createdAt: "2026-12-03T09:00:00Z" as UtcIsoString,
    })
    const secondGroupedMsg = makeMessage({
      id: 2,
      content: "Follow up from Alice",
      sender: { id: 20, email: "alice@example.com", username: "Alice" },
      createdAt: "2026-12-03T09:02:00Z" as UtcIsoString,
    })
    const ownReplyMsg = makeMessage({
      id: 3,
      content: "Thanks Alice!",
      sender: { id: 10, email: "me@example.com", username: "CurrentUser" },
      createdAt: "2026-12-03T09:05:00Z" as UtcIsoString,
      parentIri: firstMsg.iri,
    })
    const deletedMsg = makeMessage({
      id: 4,
      content: "Secret text that must not render",
      sender: { id: 10, email: "me@example.com", username: "CurrentUser" },
      createdAt: "2026-12-03T09:10:00Z" as UtcIsoString,
      isDeleted: true,
    })

    const batch: InitialChatMessagesBatch = {
      messages: [firstMsg, secondGroupedMsg, ownReplyMsg, deletedMsg],
      remainingOlderMessages: 0,
      oldestLoadedDateIso: "2026-12-03T00:00:00.000Z" as UtcIsoString,
    }
    queryClient.setQueryData(chatKeys.messages(55), batch)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <GeneralChatView organizationId={7} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.chat_general_default_name())
    expect(html).toContain("Welcome everyone")
    expect(html).toContain("Follow up from Alice")
    expect(html).toContain("Thanks Alice!")
    expect(html).toContain(m.chat_message_deleted())
    expect(html).not.toContain("Secret text that must not render")
    // Consecutive messages from Alice render only one avatar for the sender group
    expect(html.match(/data-testid="avatar"/g)).toHaveLength(1)
    // Reply indicator renders the parent snippet
    expect(html).toContain(m.chat_reply_jump_aria_label({ user: "Alice" }))
    // Button must NOT be rendered when there are no older messages
    expect(html).not.toContain(m.chat_load_older_messages())
  })

  it("renders the load older messages button when remainingOlderMessages > 0", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(chatKeys.generalChat(7, 10), sampleGeneralChat)
    queryClient.setQueryData(chatKeys.messages(55), {
      messages: [],
      remainingOlderMessages: 4,
      oldestLoadedDateIso: "2026-12-03T00:00:00.000Z" as UtcIsoString,
    } satisfies InitialChatMessagesBatch)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <GeneralChatView organizationId={7} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.chat_load_older_messages())
    expect(html).toContain(m.chat_no_messages_title())
  })

  it("renders date separators when messages span multiple calendar days", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(chatKeys.generalChat(7, 10), sampleGeneralChat)
    queryClient.setQueryData(chatKeys.messages(55), {
      messages: [
        makeMessage({
          id: 1,
          content: "Yesterday note",
          createdAt: "2026-12-02T10:00:00Z" as UtcIsoString,
        }),
        makeMessage({
          id: 2,
          content: "Today note",
          createdAt: "2026-12-03T10:00:00Z" as UtcIsoString,
        }),
      ],
      remainingOlderMessages: 0,
      oldestLoadedDateIso: "2026-12-02T00:00:00.000Z" as UtcIsoString,
    } satisfies InitialChatMessagesBatch)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <GeneralChatView organizationId={7} />
      </QueryClientProvider>
    )

    expect(html).toContain('dateTime="2026-12-02T10:00:00Z"')
    expect(html).toContain('dateTime="2026-12-03T10:00:00Z"')
    expect(html).toContain("Yesterday note")
    expect(html).toContain("Today note")
  })

  it("renders resolved @user and #issue mentions in the general chat", () => {
    const queryClient = createSeededQueryClient()
    const generalWithMembers: Chat = {
      ...sampleGeneralChat,
      chatMembers: [
        {
          id: 1,
          chatIri: sampleGeneralChat.iri,
          member: { id: 20, email: "alice@example.com", username: "Alice" },
          role: "MEMBER",
          joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
        },
      ],
    }
    const resources: ChatMentionResources = {
      projects: [{ kind: "project", id: 10, organizationId: 7, name: "Web" }],
      issues: [
        {
          kind: "issue",
          id: 501,
          key: "WEB-7",
          title: "Polish mentions",
          projectId: 10,
          projectName: "Web",
          organizationId: 7,
        },
      ],
      sprints: [],
    }

    queryClient.setQueryData(chatKeys.generalChat(7, 10), generalWithMembers)
    queryClient.setQueryData(chatKeys.organizationChats(7, 10), [
      generalWithMembers,
    ])
    queryClient.setQueryData(chatKeys.mentionResources(7, null), resources)
    queryClient.setQueryData(chatKeys.messages(55), {
      messages: [
        makeMessage({
          id: 1,
          content: "cc @Alice on #WEB-7",
        }),
      ],
      remainingOlderMessages: 0,
      oldestLoadedDateIso: "2026-12-03T00:00:00.000Z" as UtcIsoString,
    } satisfies InitialChatMessagesBatch)

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <GeneralChatView organizationId={7} />
      </QueryClientProvider>
    )

    expect(html).toContain('data-mention-kind="user"')
    expect(html).toContain("@Alice")
    expect(html).toContain('href="/organizations/7/projects/10/issues/501"')
  })
})
