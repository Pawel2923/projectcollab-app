import { describe, expect, it } from "vitest"
import type {
  ApiChatDto,
  ApiChatMessageDto,
  ApiHydraCollectionDto,
} from "../dto/chat-api.dto"
import { ChatMapper } from "./chat.mapper"

describe("ChatMapper", () => {
  it("maps JSON-LD chat collections into frozen domain Chat entities", () => {
    const dto: ApiHydraCollectionDto<ApiChatDto> = {
      member: [
        {
          "@id": "/core-api/chats/12",
          id: 12,
          name: "General",
          type: "general",
          organization: "/core-api/organizations/4",
          chatMembers: [
            {
              "@id": "/core-api/chat_members/101",
              id: 101,
              chat: "/core-api/chats/12",
              member: {
                id: 7,
                email: "alice@example.com",
                username: "Alice",
              },
              role: { value: "CREATOR" },
              joinedAt: "2026-10-01T12:00:00Z",
            },
          ],
        },
      ],
      totalItems: 1,
    }

    const chats = ChatMapper.toChats(dto)

    expect(chats).toHaveLength(1)
    expect(Object.isFrozen(chats)).toBe(true)
    expect(Object.isFrozen(chats[0])).toBe(true)
    expect(chats[0]).toEqual({
      id: 12,
      iri: "/core-api/chats/12",
      name: "General",
      type: "general",
      organizationId: 4,
      organizationIri: "/core-api/organizations/4",
      chatMembers: [
        {
          id: 101,
          chatIri: "/core-api/chats/12",
          member: {
            id: 7,
            email: "alice@example.com",
            username: "Alice",
          },
          role: "CREATOR",
          joinedAt: "2026-10-01T12:00:00Z",
        },
      ],
    })
  })

  it("maps messages with string parent IRI and expanded object parent IRI consistently", () => {
    const stringParentDto: ApiChatMessageDto = {
      "@id": "/core-api/messages/20",
      id: 20,
      content: "Reply via string",
      chat: "/core-api/chats/12",
      sender: {
        "@id": "/core-api/chat_members/101",
        member: { id: 7, email: "alice@example.com", username: null },
      },
      createdAt: "2026-12-03T10:15:00Z",
      updatedAt: null,
      isDeleted: false,
      parent: "/core-api/messages/19",
    }

    const objectParentDto: ApiChatMessageDto = {
      ...stringParentDto,
      "@id": "/core-api/messages/21",
      id: 21,
      parent: { "@id": "/core-api/messages/19" },
      isDeleted: true,
    }

    const mappedString = ChatMapper.toChatMessage(stringParentDto)
    const mappedObject = ChatMapper.toChatMessage(objectParentDto)

    expect(mappedString.parentIri).toBe("/core-api/messages/19")
    expect(mappedString.sender).toEqual({
      id: 7,
      email: "alice@example.com",
      username: undefined,
    })
    expect(mappedObject.parentIri).toBe("/core-api/messages/19")
    expect(mappedObject.isDeleted).toBe(true)
  })

  it("extracts totalItems from both standard and hydra-prefixed collections", () => {
    expect(ChatMapper.extractTotalItems({ totalItems: 42 })).toBe(42)
    expect(ChatMapper.extractTotalItems({ "hydra:totalItems": 17 })).toBe(17)
    expect(ChatMapper.extractTotalItems({ member: [{ id: 1 }] })).toBe(1)
  })

  it("safely maps valid Mercure payloads and ignores malformed frames", () => {
    const valid = ChatMapper.tryMapRealtimeMessage({
      "@id": "/core-api/messages/55",
      id: 55,
      content: "Live update",
      chat: "/core-api/chats/12",
      sender: {
        member: { id: 9, email: "bob@example.com", username: "Bob" },
      },
      createdAt: "2026-12-03T15:00:00Z",
      isDeleted: false,
      parent: { "@id": "/core-api/messages/50" },
    })

    expect(valid).toEqual({
      id: 55,
      iri: "/core-api/messages/55",
      chatIri: "/core-api/chats/12",
      content: "Live update",
      sender: { id: 9, email: "bob@example.com", username: "Bob" },
      createdAt: "2026-12-03T15:00:00Z",
      updatedAt: null,
      isDeleted: false,
      parentIri: "/core-api/messages/50",
      systemMessage: null,
    })

    expect(ChatMapper.tryMapRealtimeMessage(null)).toBeNull()
    expect(ChatMapper.tryMapRealtimeMessage({ id: "bad" })).toBeNull()
    expect(
      ChatMapper.tryMapRealtimeMessage({
        id: 1,
        content: "x",
        chat: "/core-api/chats/1",
        createdAt: "not-a-date",
      })
    ).toBeNull()
  })

  it("maps Mercure soft-delete payloads with isDeleted: true", () => {
    const deleted = ChatMapper.tryMapRealtimeMessage({
      "@context": "/contexts/Message",
      "@id": "/core-api/messages/42",
      "@type": "Message",
      id: 42,
      content: "Original text",
      chat: "/core-api/chats/5",
      sender: {
        "@id": "/core-api/chat_members/1",
        member: { id: 7, email: "alice@example.com", username: "Alice" },
      },
      createdAt: "2026-12-04T07:00:00Z",
      updatedAt: "2026-12-04T07:05:00Z",
      isDeleted: true,
      parent: null,
      replies: [],
    })

    expect(deleted).not.toBeNull()
    expect(deleted?.id).toBe(42)
    expect(deleted?.isDeleted).toBe(true)
    expect(deleted?.updatedAt).toBe("2026-12-04T07:05:00Z")
  })

  it("handles unexpanded IRI strings in chatMembers and detects expansion state", () => {
    const unexpandedDto: ApiChatDto = {
      "@id": "/core-api/chats/33",
      id: 33,
      name: "New Group",
      type: "group",
      organization: "/core-api/organizations/9",
      chatMembers: ["/.well-known/genid/1", "/.well-known/genid/2"],
    }

    expect(ChatMapper.hasExpandedChatMembers(unexpandedDto)).toBe(false)
    const mapped = ChatMapper.toChat(unexpandedDto)
    expect(mapped.id).toBe(33)
    expect(mapped.organizationId).toBe(9)
    expect(mapped.chatMembers).toEqual([])
  })

  it("maps valid Mercure Chat payloads and ignores invalid frames", () => {
    const valid = ChatMapper.tryMapRealtimeChat({
      "@id": "/core-api/chats/44",
      "@type": "Chat",
      id: 44,
      name: "__dm__:7:42",
      type: "direct",
      organization: "/core-api/organizations/3",
      chatMembers: [
        {
          id: 5,
          member: { id: 7, email: "bob@example.com", username: "Bob" },
          role: { value: "MEMBER" },
          joinedAt: "2026-12-04T07:00:00Z",
        },
      ],
    })

    expect(valid).not.toBeNull()
    expect(valid?.id).toBe(44)
    expect(valid?.organizationId).toBe(3)
    expect(valid?.type).toBe("direct")
    expect(valid?.chatMembers).toHaveLength(1)

    expect(ChatMapper.tryMapRealtimeChat(null)).toBeNull()
    expect(
      ChatMapper.tryMapRealtimeChat({ "@type": "Message", id: 1 })
    ).toBeNull()
  })

  it("falls back to senderUser when sender ChatMember was removed from the chat", () => {
    const messageFromRemovedMember: ApiChatMessageDto = {
      "@id": "/core-api/messages/90",
      id: 90,
      content: "Historical message",
      chat: "/core-api/chats/22",
      sender: null,
      senderUser: {
        id: 7,
        email: "bob@example.com",
        username: "Bob Builder",
      },
      createdAt: "2026-12-04T11:00:00Z",
      updatedAt: null,
      isDeleted: false,
      parent: null,
    }

    const mapped = ChatMapper.toChatMessage(messageFromRemovedMember)
    expect(mapped.sender).toEqual({
      id: 7,
      email: "bob@example.com",
      username: "Bob Builder",
    })
  })

  it("maps structured systemType and systemPayload into systemMessage metadata", () => {
    const joinedDto: ApiChatMessageDto = {
      "@id": "/core-api/messages/95",
      id: 95,
      content: "@Carol Danvers joined the chat",
      chat: "/core-api/chats/22",
      sender: null,
      systemType: "member_joined",
      systemPayload: {
        userId: 8,
        username: "Carol Danvers",
        email: "carol@example.com",
      },
      createdAt: "2026-12-04T12:00:00Z",
      updatedAt: null,
      isDeleted: false,
      parent: null,
    }

    const removedEmailOnlyDto: ApiChatMessageDto = {
      ...joinedDto,
      "@id": "/core-api/messages/96",
      id: 96,
      content: "@bob@example.com was removed from the chat",
      systemType: "member_removed",
      systemPayload: {
        userId: 7,
        username: null,
        email: "bob@example.com",
      },
    }

    expect(ChatMapper.toChatMessage(joinedDto).systemMessage).toEqual({
      kind: "member_joined",
      targetDisplayName: "Carol Danvers",
    })
    expect(ChatMapper.toChatMessage(removedEmailOnlyDto).systemMessage).toEqual(
      {
        kind: "member_removed",
        targetDisplayName: "bob@example.com",
      }
    )
  })

  it("extracts linkedProjectId from chat.project or chat.issue.project when present", () => {
    const projectChat = ChatMapper.toChat({
      id: 30,
      name: "Project Chat",
      type: "group",
      organization: "/core-api/organizations/4",
      project: "/core-api/projects/19",
      chatMembers: [],
    })
    const issueChat = ChatMapper.toChat({
      id: 31,
      name: "Issue Chat",
      type: "group",
      organization: "/core-api/organizations/4",
      issue: { id: 88, project: { "@id": "/core-api/projects/27" } },
      chatMembers: [],
    })

    expect(projectChat.linkedProjectId).toBe(19)
    expect(issueChat.linkedProjectId).toBe(27)
  })
})
