import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { ok } from "@/shared/result"
import type { ChatMessage } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { EditChatMessageUseCase } from "./edit-chat-message.use-case"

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

const updatedMessage: ChatMessage = {
  id: 50,
  iri: "/core-api/messages/50",
  chatIri: "/core-api/chats/22",
  content: "Edited text",
  sender: { id: 42, email: "me@example.com", username: "Me" },
  createdAt: "2026-12-03T10:00:00Z" as UtcIsoString,
  updatedAt: "2026-12-03T10:05:00Z" as UtcIsoString,
  isDeleted: false,
  parentIri: null,
}

describe("EditChatMessageUseCase", () => {
  it("trims content and delegates to gateway.editMessage", async () => {
    const gateway = createMockGateway({
      editMessage: vi.fn().mockResolvedValue(ok(updatedMessage)),
    })
    const useCase = new EditChatMessageUseCase(gateway)

    const result = await useCase.execute({
      messageId: 50,
      content: "  Edited text  ",
    })

    expect(gateway.editMessage).toHaveBeenCalledWith({
      messageId: 50,
      content: "Edited text",
    })
    expect(result).toEqual(ok(updatedMessage))
  })

  it("rejects empty content or invalid messageId without calling gateway", async () => {
    const gateway = createMockGateway()
    const useCase = new EditChatMessageUseCase(gateway)

    const blankResult = await useCase.execute({
      messageId: 50,
      content: "   ",
    })
    const badIdResult = await useCase.execute({
      messageId: 0,
      content: "Valid",
    })

    expect(gateway.editMessage).not.toHaveBeenCalled()
    expect(blankResult.ok).toBe(false)
    if (!blankResult.ok) expect(blankResult.error.kind).toBe("validation_error")
    expect(badIdResult.ok).toBe(false)
    if (!badIdResult.ok) expect(badIdResult.error.kind).toBe("not_found")
  })
})
