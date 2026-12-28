import { describe, expect, it, vi } from "vitest"
import { createApiError, type apiClient } from "@/shared/api"
import { HttpChatGateway } from "./http-chat-gateway"

function createMockApiClient() {
  return {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  } as unknown as typeof apiClient & {
    get: ReturnType<typeof vi.fn>
    post: ReturnType<typeof vi.fn>
    patch: ReturnType<typeof vi.fn>
    delete: ReturnType<typeof vi.fn>
  }
}

const sampleMessageDto = {
  "@id": "/core-api/messages/10",
  id: 10,
  content: "Hello team",
  chat: "/core-api/chats/5",
  sender: {
    member: { id: 3, email: "alice@example.com", username: "Alice" },
  },
  createdAt: "2026-12-03T10:00:00Z",
  updatedAt: null,
  isDeleted: false,
  parent: null,
}

describe("HttpChatGateway", () => {
  it("fetches user chats for an organization", async () => {
    const mockClient = createMockApiClient()
    mockClient.get.mockResolvedValue({
      member: [
        {
          "@id": "/core-api/chats/5",
          id: 5,
          name: "General",
          type: "general",
          organization: "/core-api/organizations/2",
          chatMembers: [],
        },
      ],
    })

    const gateway = new HttpChatGateway({ apiClient: mockClient })
    const result = await gateway.listUserOrganizationChats({
      organizationId: 2,
      memberUserId: 9,
    })

    expect(mockClient.get).toHaveBeenCalledWith(
      "/core-api/chats?organizationId=2&chatMembers.member=9&page=1&itemsPerPage=200"
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value).toHaveLength(1)
      expect(result.value[0]?.type).toBe("general")
    }
  })

  it("lists messages for a date window and counts total messages", async () => {
    const mockClient = createMockApiClient()
    mockClient.get
      .mockResolvedValueOnce({ member: [sampleMessageDto] })
      .mockResolvedValueOnce({ member: [sampleMessageDto], totalItems: 24 })

    const gateway = new HttpChatGateway({ apiClient: mockClient })

    const listResult = await gateway.listMessages({
      chatId: 5,
      createdAfterIso: "2026-12-03T00:00:00.000Z",
      createdBeforeIso: "2026-12-03T23:59:59.999Z",
    })
    const countResult = await gateway.countMessages(5)

    expect(mockClient.get).toHaveBeenNthCalledWith(
      1,
      "/core-api/messages?chat=5&order%5BcreatedAt%5D=desc&createdAt%5Bafter%5D=2026-12-03T00%3A00%3A00.000Z&createdAt%5Bbefore%5D=2026-12-03T23%3A59%3A59.999Z&page=1&itemsPerPage=200"
    )
    expect(mockClient.get).toHaveBeenNthCalledWith(
      2,
      "/core-api/messages?chat=5&itemsPerPage=1&pagination=true"
    )
    expect(listResult.ok).toBe(true)
    expect(countResult).toEqual({ ok: true, value: 24 })
  })

  it("probes latest older message strictly before a timestamp", async () => {
    const mockClient = createMockApiClient()
    mockClient.get.mockResolvedValue({
      member: [sampleMessageDto],
      totalItems: 7,
    })

    const gateway = new HttpChatGateway({ apiClient: mockClient })
    const result = await gateway.probeOlderMessages({
      chatId: 5,
      strictlyBeforeIso: "2026-12-03T00:00:00.000Z",
    })

    expect(mockClient.get).toHaveBeenCalledWith(
      "/core-api/messages?chat=5&order%5BcreatedAt%5D=desc&createdAt%5Bstrictly_before%5D=2026-12-03T00%3A00%3A00.000Z&itemsPerPage=1&pagination=true"
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.totalOlderMessages).toBe(7)
      expect(result.value.latestMessage?.id).toBe(10)
    }
  })

  it("fetches a message by IRI whether or not /core-api prefix is present", async () => {
    const mockClient = createMockApiClient()
    mockClient.get.mockResolvedValue(sampleMessageDto)

    const gateway = new HttpChatGateway({ apiClient: mockClient })

    await gateway.getMessageByIri("/core-api/messages/10")
    await gateway.getMessageByIri("/messages/10")

    expect(mockClient.get).toHaveBeenNthCalledWith(1, "/core-api/messages/10")
    expect(mockClient.get).toHaveBeenNthCalledWith(2, "/core-api/messages/10")
  })

  it("sends messages with JSON-LD headers and optional parent IRI", async () => {
    const mockClient = createMockApiClient()
    mockClient.post.mockResolvedValue(sampleMessageDto)

    const gateway = new HttpChatGateway({ apiClient: mockClient })

    await gateway.sendMessage({
      chatIri: "/core-api/chats/5",
      content: "Hello",
    })
    await gateway.sendMessage({
      chatIri: "/core-api/chats/5",
      content: "Reply",
      parentIri: "/core-api/messages/10",
    })

    expect(mockClient.post).toHaveBeenNthCalledWith(
      1,
      "/core-api/messages",
      { content: "Hello", chat: "/core-api/chats/5" },
      {
        headers: {
          "Content-Type": "application/ld+json",
          Accept: "application/ld+json",
        },
      }
    )
    expect(mockClient.post).toHaveBeenNthCalledWith(
      2,
      "/core-api/messages",
      {
        content: "Reply",
        chat: "/core-api/chats/5",
        parent: "/core-api/messages/10",
      },
      {
        headers: {
          "Content-Type": "application/ld+json",
          Accept: "application/ld+json",
        },
      }
    )
  })

  it("soft deletes messages with merge-patch+json headers", async () => {
    const mockClient = createMockApiClient()
    mockClient.patch.mockResolvedValue({ ...sampleMessageDto, isDeleted: true })

    const gateway = new HttpChatGateway({ apiClient: mockClient })
    const result = await gateway.deleteMessage({ messageId: 10 })

    expect(mockClient.patch).toHaveBeenCalledWith(
      "/core-api/messages/10",
      { isDeleted: true },
      {
        headers: {
          "Content-Type": "application/merge-patch+json",
          Accept: "application/ld+json",
        },
      }
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.isDeleted).toBe(true)
    }
  })

  it("translates API errors into typed ChatError variants", async () => {
    const mockClient = createMockApiClient()
    mockClient.get
      .mockRejectedValueOnce(createApiError(404, null, "Not found"))
      .mockRejectedValueOnce(createApiError(403, null, "Forbidden"))
    mockClient.post.mockRejectedValueOnce(
      createApiError(
        422,
        {
          violations: [{ propertyPath: "content", message: "Blank" }],
        },
        "Unprocessable"
      )
    )

    const gateway = new HttpChatGateway({ apiClient: mockClient })

    const notFound = await gateway.getMessageByIri("/core-api/messages/999")
    const forbidden = await gateway.listUserOrganizationChats({
      organizationId: 1,
      memberUserId: 1,
    })
    const validation = await gateway.sendMessage({
      chatIri: "/core-api/chats/5",
      content: "x",
    })

    expect(notFound.ok).toBe(false)
    if (!notFound.ok) expect(notFound.error.kind).toBe("not_found")

    expect(forbidden.ok).toBe(false)
    if (!forbidden.ok) expect(forbidden.error.kind).toBe("forbidden")

    expect(validation.ok).toBe(false)
    if (!validation.ok) expect(validation.error.kind).toBe("validation_error")
  })

  it("fetches a single chat by id", async () => {
    const mockClient = createMockApiClient()
    mockClient.get.mockResolvedValue({
      "@id": "/core-api/chats/12",
      id: 12,
      name: "Core Devs",
      type: "group",
      organization: "/core-api/organizations/2",
      chatMembers: [],
    })

    const gateway = new HttpChatGateway({ apiClient: mockClient })
    const result = await gateway.getChat(12)

    expect(mockClient.get).toHaveBeenCalledWith("/core-api/chats/12")
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.id).toBe(12)
      expect(result.value.organizationId).toBe(2)
    }
  })

  it("creates a chat with JSON-LD payload and follows up with GET when POST returns unexpanded chatMembers IRIs", async () => {
    const mockClient = createMockApiClient()
    mockClient.post.mockResolvedValue({
      "@id": "/core-api/chats/77",
      id: 77,
      name: "Design Sync",
      type: "group",
      organization: "/core-api/organizations/2",
      chatMembers: ["/.well-known/genid/1"],
    })
    mockClient.get.mockResolvedValue({
      "@id": "/core-api/chats/77",
      id: 77,
      name: "Design Sync",
      type: "group",
      organization: "/core-api/organizations/2",
      chatMembers: [
        {
          id: 501,
          member: { id: 1, email: "me@example.com", username: "Me" },
          role: { value: "CREATOR" },
          joinedAt: "2026-12-04T07:00:00Z",
        },
      ],
    })

    const gateway = new HttpChatGateway({ apiClient: mockClient })
    const result = await gateway.createChat({
      organizationId: 2,
      type: "group",
      name: "Design Sync",
      memberEmails: ["bob@example.com"],
    })

    expect(mockClient.post).toHaveBeenCalledWith(
      "/core-api/chats",
      {
        organization: "/core-api/organizations/2",
        type: "group",
        name: "Design Sync",
        members: ["bob@example.com"],
      },
      {
        headers: {
          "Content-Type": "application/ld+json",
          Accept: "application/ld+json",
        },
      }
    )
    expect(mockClient.get).toHaveBeenCalledWith("/core-api/chats/77")
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.chatMembers).toHaveLength(1)
      expect(result.value.chatMembers[0]?.role).toBe("CREATOR")
    }
  })

  it("translates duplicate chat name errors into chat_name_conflict", async () => {
    const mockClient = createMockApiClient()
    mockClient.post.mockRejectedValue(
      createApiError(
        500,
        null,
        "SQLSTATE[23505]: Unique violation: UNIQ_CHAT_NAME_ORG"
      )
    )

    const gateway = new HttpChatGateway({ apiClient: mockClient })
    const result = await gateway.createChat({
      organizationId: 2,
      type: "group",
      name: "General",
      memberEmails: ["bob@example.com"],
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("chat_name_conflict")
    }
  })

  it("invites a chat member and maps already-a-member 400 errors", async () => {
    const mockClient = createMockApiClient()
    mockClient.post
      .mockResolvedValueOnce({ id: 99 })
      .mockRejectedValueOnce(
        createApiError(400, null, "User is already a member of this chat.")
      )

    const gateway = new HttpChatGateway({ apiClient: mockClient })
    const okResult = await gateway.inviteMember({
      chatIri: "/core-api/chats/12",
      memberUserIri: "/core-api/users/8",
    })
    const duplicateResult = await gateway.inviteMember({
      chatIri: "/core-api/chats/12",
      memberUserIri: "/core-api/users/8",
    })

    expect(mockClient.post).toHaveBeenNthCalledWith(
      1,
      "/core-api/chat_members",
      { chat: "/core-api/chats/12", member: "/core-api/users/8" },
      {
        headers: {
          "Content-Type": "application/ld+json",
          Accept: "application/ld+json",
        },
      }
    )
    expect(okResult).toEqual({ ok: true, value: undefined })
    expect(duplicateResult.ok).toBe(false)
    if (!duplicateResult.ok) {
      expect(duplicateResult.error.kind).toBe("member_already_in_chat")
    }
  })

  it("edits a message with merge-patch+json headers", async () => {
    const mockClient = createMockApiClient()
    mockClient.patch.mockResolvedValue({
      ...sampleMessageDto,
      content: "Edited hello",
      updatedAt: "2026-12-03T10:10:00Z",
    })

    const gateway = new HttpChatGateway({ apiClient: mockClient })
    const result = await gateway.editMessage({
      messageId: 10,
      content: "Edited hello",
    })

    expect(mockClient.patch).toHaveBeenCalledWith(
      "/core-api/messages/10",
      { content: "Edited hello" },
      {
        headers: {
          "Content-Type": "application/merge-patch+json",
          Accept: "application/ld+json",
        },
      }
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.content).toBe("Edited hello")
      expect(result.value.updatedAt).toBe("2026-12-03T10:10:00Z")
    }
  })

  it("removes a chat participant via DELETE /core-api/chat_members/{id} and maps 400/403/404 errors", async () => {
    const mockClient = createMockApiClient()
    mockClient.delete
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(createApiError(403, null, "Forbidden"))
      .mockRejectedValueOnce(createApiError(404, null, "Not found"))
      .mockRejectedValueOnce(
        createApiError(400, null, "Group chat creator cannot be removed.")
      )

    const gateway = new HttpChatGateway({ apiClient: mockClient })

    const okResult = await gateway.removeMember({ chatMemberId: 102 })
    const forbiddenResult = await gateway.removeMember({ chatMemberId: 102 })
    const notFoundResult = await gateway.removeMember({ chatMemberId: 999 })
    const badRequestResult = await gateway.removeMember({ chatMemberId: 101 })

    expect(mockClient.delete).toHaveBeenNthCalledWith(
      1,
      "/core-api/chat_members/102"
    )
    expect(okResult).toEqual({ ok: true, value: undefined })
    expect(forbiddenResult.ok).toBe(false)
    if (!forbiddenResult.ok)
      expect(forbiddenResult.error.kind).toBe("forbidden")
    expect(notFoundResult.ok).toBe(false)
    if (!notFoundResult.ok) expect(notFoundResult.error.kind).toBe("not_found")
    expect(badRequestResult.ok).toBe(false)
    if (!badRequestResult.ok) {
      expect(badRequestResult.error.kind).toBe("validation_error")
    }
  })
})
