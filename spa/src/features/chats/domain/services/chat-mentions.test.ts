import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import type { Chat } from "../models/chat"
import {
  EMPTY_CHAT_MENTION_CATALOG,
  type ChatMentionCatalog,
  type ChatMentionResources,
} from "../models/chat-mention"
import {
  applyMentionSuggestion,
  buildChatMentionCatalog,
  detectActiveMentionTrigger,
  filterMentionSuggestions,
  getMentionDestination,
  parseChatMentions,
} from "./chat-mentions"

const sampleResources: ChatMentionResources = {
  projects: [
    { kind: "project", id: 10, organizationId: 1, name: "Platform" },
    { kind: "project", id: 11, organizationId: 1, name: "Platform Core" },
  ],
  issues: [
    {
      kind: "issue",
      id: 101,
      key: "PLAT-12",
      title: "Fix WebSocket reconnect",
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
}

const sampleChats: readonly Chat[] = [
  {
    id: 21,
    iri: "/core-api/chats/21",
    name: "general",
    type: "general",
    organizationId: 1,
    organizationIri: "/core-api/organizations/1",
    chatMembers: [
      {
        id: 1,
        chatIri: "/core-api/chats/21",
        member: { id: 42, email: "john@example.com", username: "John Doe" },
        role: "CREATOR",
        joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
      },
      {
        id: 2,
        chatIri: "/core-api/chats/21",
        member: { id: 7, email: "bob@example.com" },
        role: "MEMBER",
        joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
      },
    ],
  },
  {
    id: 22,
    iri: "/core-api/chats/22",
    name: "__dm__:7:42",
    type: "direct",
    organizationId: 1,
    organizationIri: "/core-api/organizations/1",
    chatMembers: [
      {
        id: 3,
        chatIri: "/core-api/chats/22",
        member: { id: 42, email: "john@example.com", username: "John Doe" },
        role: "MEMBER",
        joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
      },
      {
        id: 4,
        chatIri: "/core-api/chats/22",
        member: { id: 7, email: "bob@example.com", username: "Bob Builder" },
        role: "MEMBER",
        joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
      },
    ],
  },
  {
    id: 23,
    iri: "/core-api/chats/23",
    name: "Platform",
    type: "group",
    organizationId: 1,
    organizationIri: "/core-api/organizations/1",
    chatMembers: [],
  },
]

function createSampleCatalog(): ChatMentionCatalog {
  return buildChatMentionCatalog({
    chat: sampleChats[0],
    organizationChats: sampleChats,
    resources: sampleResources,
    currentUserId: 42,
    generalChatLabel: "General",
  })
}

describe("buildChatMentionCatalog", () => {
  it("builds deduplicated users from chat members and resolves display names for general and direct chats", () => {
    const catalog = createSampleCatalog()

    expect(catalog.users).toEqual([
      {
        kind: "user",
        id: 7,
        email: "bob@example.com",
        username: undefined,
        handle: "bob@example.com",
      },
      {
        kind: "user",
        id: 42,
        email: "john@example.com",
        username: "John Doe",
        handle: "John Doe",
      },
    ])

    expect(catalog.chats.map((c) => c.displayName)).toEqual([
      "General",
      "Bob Builder",
      "Platform",
    ])
  })
})

describe("parseChatMentions", () => {
  it("parses @user and #resource mentions with multi-word names, punctuation boundaries, and case-insensitive matching", () => {
    const catalog = createSampleCatalog()
    const segments = parseChatMentions(
      "Hey (@john doe) and @bob@example.com., please check #plat-12, #Platform Core, #Sprint 1, and #General!",
      catalog
    )

    const mentions = segments.filter((segment) => segment.kind === "mention")
    expect(mentions).toHaveLength(6)
    expect(mentions[0]).toMatchObject({
      trigger: "@",
      text: "@john doe",
      target: { kind: "user", id: 42 },
    })
    expect(mentions[1]).toMatchObject({
      trigger: "@",
      text: "@bob@example.com",
      target: { kind: "user", id: 7 },
    })
    expect(mentions[2]).toMatchObject({
      trigger: "#",
      text: "#plat-12",
      target: { kind: "issue", id: 101, key: "PLAT-12" },
    })
    expect(mentions[3]).toMatchObject({
      trigger: "#",
      text: "#Platform Core",
      target: { kind: "project", id: 11 },
    })
    expect(mentions[4]).toMatchObject({
      trigger: "#",
      text: "#Sprint 1",
      target: { kind: "sprint", id: 201 },
    })
    expect(mentions[5]).toMatchObject({
      trigger: "#",
      text: "#General",
      target: { kind: "chat", id: 21 },
    })
  })

  it("ignores mid-word @ and # characters such as email addresses or C# strings", () => {
    const catalog = createSampleCatalog()
    const segments = parseChatMentions(
      "Email bob@example.com about C#Platform and foo@John Doe",
      catalog
    )

    expect(segments).toEqual([
      {
        kind: "text",
        text: "Email bob@example.com about C#Platform and foo@John Doe",
      },
    ])
  })

  it("breaks equal-length #resource ties deterministically (issue > project > sprint > chat)", () => {
    const catalog = createSampleCatalog()
    const segments = parseChatMentions("Check #Platform now", catalog)

    expect(segments).toEqual([
      { kind: "text", text: "Check " },
      {
        kind: "mention",
        trigger: "#",
        text: "#Platform",
        target: sampleResources.projects[0],
      },
      { kind: "text", text: " now" },
    ])
  })

  it("does not match internal __dm__ chat names as raw # mentions", () => {
    const catalog = createSampleCatalog()
    const segments = parseChatMentions("See #__dm__:7:42", catalog)

    expect(segments).toEqual([{ kind: "text", text: "See #__dm__:7:42" }])
  })

  it("returns a single text segment when catalog is empty", () => {
    expect(
      parseChatMentions("Hello @John #PLAT-12", EMPTY_CHAT_MENTION_CATALOG)
    ).toEqual([{ kind: "text", text: "Hello @John #PLAT-12" }])
  })
})

describe("detectActiveMentionTrigger", () => {
  it("detects @ and # triggers at start of text, after space, or after opening punctuation", () => {
    expect(detectActiveMentionTrigger("@jo", 3)).toEqual({
      trigger: "@",
      query: "jo",
      startIndex: 0,
      endIndex: 3,
    })
    expect(detectActiveMentionTrigger("Check (#PLA", 11)).toEqual({
      trigger: "#",
      query: "PLA",
      startIndex: 7,
      endIndex: 11,
    })
  })

  it("supports spaces in queries and skips mid-word @ in email handles", () => {
    expect(detectActiveMentionTrigger("Ping @bob@ex", 12)).toEqual({
      trigger: "@",
      query: "bob@ex",
      startIndex: 5,
      endIndex: 12,
    })
    expect(detectActiveMentionTrigger("Check #Platform Co", 18)).toEqual({
      trigger: "#",
      query: "Platform Co",
      startIndex: 6,
      endIndex: 18,
    })
  })

  it("returns null for mid-word triggers, leading whitespace after trigger, or line breaks", () => {
    expect(detectActiveMentionTrigger("email bob@ex", 12)).toBeNull()
    expect(detectActiveMentionTrigger("# Heading", 9)).toBeNull()
    expect(detectActiveMentionTrigger("@\nJohn", 6)).toBeNull()
  })
})

describe("filterMentionSuggestions", () => {
  it("filters and ranks @user suggestions by prefix match before substring match", () => {
    const catalog = createSampleCatalog()
    const results = filterMentionSuggestions(catalog, "@", "bob")

    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      trigger: "@",
      token: "bob@example.com",
      primaryLabel: "bob@example.com",
      target: { kind: "user", id: 7 },
    })
  })

  it("filters #resource suggestions across issues, projects, sprints, and chats", () => {
    const catalog = createSampleCatalog()
    const results = filterMentionSuggestions(catalog, "#", "plat")

    expect(results.map((item) => item.token)).toEqual([
      "PLAT-12",
      "Platform",
      "Platform Core",
      "Platform",
      "Sprint 1",
    ])
    expect(results[0]?.target.kind).toBe("issue")
    expect(results[1]?.target.kind).toBe("project")
    expect(results[3]?.target.kind).toBe("chat")
    expect(results[4]?.target.kind).toBe("sprint")
  })
})

describe("applyMentionSuggestion", () => {
  it("replaces active trigger with formatted token and trailing space and returns next caret position", () => {
    const trigger = detectActiveMentionTrigger("Hey @jo!", 7)
    expect(trigger).not.toBeNull()
    const applied = applyMentionSuggestion("Hey @jo!", trigger!, {
      id: "user:42",
      trigger: "@",
      token: "John Doe",
      primaryLabel: "John Doe",
      secondaryLabel: "john@example.com",
      target: {
        kind: "user",
        id: 42,
        email: "john@example.com",
        username: "John Doe",
        handle: "John Doe",
      },
    })

    expect(applied.nextText).toBe("Hey @John Doe !")
    expect(applied.nextCursorIndex).toBe("Hey @John Doe ".length)
  })

  it("avoids inserting duplicate space when a space already follows the trigger", () => {
    const trigger = detectActiveMentionTrigger("Check #pl now", 9)
    expect(trigger).not.toBeNull()
    const applied = applyMentionSuggestion("Check #pl now", trigger!, {
      id: "project:10",
      trigger: "#",
      token: "Platform",
      primaryLabel: "Platform",
      target: sampleResources.projects[0],
    })

    expect(applied.nextText).toBe("Check #Platform now")
    expect(applied.nextCursorIndex).toBe("Check #Platform ".length)
  })
})

describe("getMentionDestination", () => {
  it("returns spa-chat destination for chat mentions, legacy-href for project/issue/sprint, and none for user", () => {
    const catalog = createSampleCatalog()

    expect(getMentionDestination(catalog.chats[0])).toEqual({
      kind: "spa-chat",
      organizationId: 1,
      chatId: 21,
    })
    expect(getMentionDestination(catalog.projects[0])).toEqual({
      kind: "legacy-href",
      resourceKind: "project",
      href: "/organizations/1/projects/10/summary",
    })
    expect(getMentionDestination(catalog.issues[0])).toEqual({
      kind: "legacy-href",
      resourceKind: "issue",
      href: "/organizations/1/projects/10/issues/101",
    })
    expect(getMentionDestination(catalog.sprints[0])).toEqual({
      kind: "legacy-href",
      resourceKind: "sprint",
      href: "/organizations/1/projects/10/sprints",
    })
    expect(getMentionDestination(catalog.users[0])).toEqual({
      kind: "none",
    })
  })
})
