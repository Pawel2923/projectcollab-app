import { describe, expect, it, vi } from "vitest"
import { ok } from "@/shared/result"
import type { Chat } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { GetChatUseCase } from "./get-chat.use-case"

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

const sampleChat: Chat = {
  id: 22,
  iri: "/core-api/chats/22",
  name: "Core Team",
  type: "group",
  organizationId: 5,
  organizationIri: "/core-api/organizations/5",
  chatMembers: [],
}

describe("GetChatUseCase", () => {
  it("returns the chat when it belongs to the requested organization", async () => {
    const gateway = createMockGateway({
      getChat: vi.fn().mockResolvedValue(ok(sampleChat)),
    })
    const useCase = new GetChatUseCase(gateway)

    const result = await useCase.execute({ organizationId: 5, chatId: 22 })

    expect(gateway.getChat).toHaveBeenCalledWith(22)
    expect(result).toEqual(ok(sampleChat))
  })

  it("returns not_found when the fetched chat belongs to a different organization", async () => {
    const gateway = createMockGateway({
      getChat: vi.fn().mockResolvedValue(ok(sampleChat)),
    })
    const useCase = new GetChatUseCase(gateway)

    const result = await useCase.execute({ organizationId: 99, chatId: 22 })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("not_found")
    }
  })

  it("returns not_found for invalid chatId without calling gateway", async () => {
    const gateway = createMockGateway()
    const useCase = new GetChatUseCase(gateway)

    const result = await useCase.execute({ organizationId: 5, chatId: 0 })

    expect(gateway.getChat).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("not_found")
    }
  })
})
