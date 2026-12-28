import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { err, ok } from "@/shared/result"
import { createForbiddenChatError } from "../../domain/errors/chat-error"
import type { ChatMessage } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { DeleteChatMessageUseCase } from "./delete-chat-message.use-case"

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

describe("DeleteChatMessageUseCase", () => {
  it("delegates soft delete to the gateway", async () => {
    const gateway = createMockGateway()
    const deleted: ChatMessage = {
      id: 15,
      iri: "/core-api/messages/15",
      chatIri: "/core-api/chats/5",
      content: "Old text",
      sender: { id: 1, email: "a@example.com", username: "Alice" },
      createdAt: "2026-12-03T12:00:00Z" as UtcIsoString,
      updatedAt: "2026-12-03T12:05:00Z" as UtcIsoString,
      isDeleted: true,
      parentIri: null,
    }
    vi.mocked(gateway.deleteMessage).mockResolvedValue(ok(deleted))

    const useCase = new DeleteChatMessageUseCase(gateway)
    const result = await useCase.execute({ messageId: 15 })

    expect(gateway.deleteMessage).toHaveBeenCalledWith({ messageId: 15 })
    expect(result).toEqual(ok(deleted))
  })

  it("propagates forbidden errors from the gateway", async () => {
    const gateway = createMockGateway()
    const error = createForbiddenChatError("Cannot delete others' messages")
    vi.mocked(gateway.deleteMessage).mockResolvedValue(err(error))

    const useCase = new DeleteChatMessageUseCase(gateway)
    const result = await useCase.execute({ messageId: 15 })

    expect(result).toEqual(err(error))
  })
})
