import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { ok } from "@/shared/result"
import type { ChatMessage } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { SendChatMessageUseCase } from "./send-chat-message.use-case"

function createMockGateway(): ChatGatewayPort {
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
  }
}

describe("SendChatMessageUseCase", () => {
  it("trims message content and sends it with optional parentIri", async () => {
    const gateway = createMockGateway()
    const created: ChatMessage = {
      id: 100,
      iri: "/core-api/messages/100",
      chatIri: "/core-api/chats/5",
      content: "Hello\nworld",
      sender: { id: 1, email: "a@example.com", username: "Alice" },
      createdAt: "2026-12-03T12:00:00Z" as UtcIsoString,
      updatedAt: null,
      isDeleted: false,
      parentIri: "/core-api/messages/10",
    }
    vi.mocked(gateway.sendMessage).mockResolvedValue(ok(created))

    const useCase = new SendChatMessageUseCase(gateway)
    const result = await useCase.execute({
      chatIri: "/core-api/chats/5",
      content: "  Hello\nworld  ",
      parentIri: "/core-api/messages/10",
    })

    expect(gateway.sendMessage).toHaveBeenCalledWith({
      chatIri: "/core-api/chats/5",
      content: "Hello\nworld",
      parentIri: "/core-api/messages/10",
    })
    expect(result).toEqual(ok(created))
  })

  it("rejects empty or whitespace-only messages at the application boundary", async () => {
    const gateway = createMockGateway()
    const useCase = new SendChatMessageUseCase(gateway)

    const result = await useCase.execute({
      chatIri: "/core-api/chats/5",
      content: "   \n  ",
    })

    expect(gateway.sendMessage).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("validation_error")
    }
  })
})
