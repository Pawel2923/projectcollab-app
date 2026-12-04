import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { err, ok } from "@/shared/result"
import { createChatNotFoundError } from "../../domain/errors/chat-error"
import type { ChatMessage } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { GetChatMessageUseCase } from "./get-chat-message.use-case"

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

describe("GetChatMessageUseCase", () => {
  it("fetches a message by its IRI", async () => {
    const gateway = createMockGateway()
    const message: ChatMessage = {
      id: 42,
      iri: "/core-api/messages/42",
      chatIri: "/core-api/chats/5",
      content: "Parent content",
      sender: { id: 1, email: "a@example.com", username: "Alice" },
      createdAt: "2026-12-01T10:00:00Z" as UtcIsoString,
      updatedAt: null,
      isDeleted: false,
      parentIri: null,
    }
    vi.mocked(gateway.getMessageByIri).mockResolvedValue(ok(message))

    const useCase = new GetChatMessageUseCase(gateway)
    const result = await useCase.execute("/core-api/messages/42")

    expect(gateway.getMessageByIri).toHaveBeenCalledWith(
      "/core-api/messages/42"
    )
    expect(result).toEqual(ok(message))
  })

  it("rejects blank IRIs without calling the gateway", async () => {
    const gateway = createMockGateway()
    const useCase = new GetChatMessageUseCase(gateway)

    const result = await useCase.execute("   ")

    expect(gateway.getMessageByIri).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("not_found")
    }
  })

  it("propagates gateway not_found error", async () => {
    const gateway = createMockGateway()
    const error = createChatNotFoundError("Deleted parent")
    vi.mocked(gateway.getMessageByIri).mockResolvedValue(err(error))

    const useCase = new GetChatMessageUseCase(gateway)
    const result = await useCase.execute("/core-api/messages/99")

    expect(result).toEqual(err(error))
  })
})
