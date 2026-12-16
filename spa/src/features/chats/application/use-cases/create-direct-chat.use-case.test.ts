import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { ok } from "@/shared/result"
import type { Chat } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { CreateDirectChatUseCase } from "./create-direct-chat.use-case"

function createMockGateway(
  overrides: Partial<ChatGatewayPort> = {}
): ChatGatewayPort {
  return {
    listUserOrganizationChats: vi.fn(),
    getChat: vi.fn(),
    createChat: vi.fn(),
    inviteMember: vi.fn(),
    removeMember: vi.fn(),
    listMessages: vi.fn(),
    countMessages: vi.fn(),
    probeOlderMessages: vi.fn(),
    getMessageByIri: vi.fn(),
    sendMessage: vi.fn(),
    editMessage: vi.fn(),
    deleteMessage: vi.fn(),
    ...overrides,
  }
}

const existingDm: Chat = {
  id: 30,
  iri: "/core-api/chats/30",
  name: "__dm__:7:42",
  type: "direct",
  organizationId: 1,
  organizationIri: "/core-api/organizations/1",
  chatMembers: [
    {
      id: 1,
      chatIri: "/core-api/chats/30",
      member: { id: 42, email: "me@example.com", username: "Me" },
      role: "CREATOR",
      joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
    },
    {
      id: 2,
      chatIri: "/core-api/chats/30",
      member: { id: 7, email: "bob@example.com", username: "Bob" },
      role: "MEMBER",
      joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
    },
  ],
}

describe("CreateDirectChatUseCase", () => {
  it("reuses an existing 1:1 direct chat without calling gateway.createChat", async () => {
    const gateway = createMockGateway()
    const useCase = new CreateDirectChatUseCase(gateway)

    const result = await useCase.execute({
      organizationId: 1,
      currentUserId: 42,
      targetUserId: 7,
      targetEmail: "bob@example.com",
      existingChats: [existingDm],
    })

    expect(gateway.createChat).not.toHaveBeenCalled()
    expect(result).toEqual(ok({ chat: existingDm, wasCreated: false }))
  })

  it("creates a new direct chat with a deterministic __dm__ internal key when none exists", async () => {
    const createdDm: Chat = { ...existingDm, id: 31, name: "__dm__:8:42" }
    const gateway = createMockGateway({
      createChat: vi.fn().mockResolvedValue(ok(createdDm)),
    })
    const useCase = new CreateDirectChatUseCase(gateway)

    const result = await useCase.execute({
      organizationId: 1,
      currentUserId: 42,
      targetUserId: 8,
      targetEmail: "  carol@example.com  ",
      existingChats: [existingDm],
    })

    expect(gateway.createChat).toHaveBeenCalledWith({
      organizationId: 1,
      type: "direct",
      name: "__dm__:8:42",
      memberEmails: ["carol@example.com"],
    })
    expect(result).toEqual(ok({ chat: createdDm, wasCreated: true }))
  })

  it("rejects starting a direct chat with oneself", async () => {
    const gateway = createMockGateway()
    const useCase = new CreateDirectChatUseCase(gateway)

    const result = await useCase.execute({
      organizationId: 1,
      currentUserId: 42,
      targetUserId: 42,
      targetEmail: "me@example.com",
      existingChats: [],
    })

    expect(gateway.createChat).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("validation_error")
    }
  })
})
