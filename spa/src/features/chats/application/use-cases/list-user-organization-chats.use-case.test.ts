import { describe, expect, it, vi } from "vitest"
import { ok } from "@/shared/result"
import type { Chat } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { ListUserOrganizationChatsUseCase } from "./list-user-organization-chats.use-case"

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
  id: 1,
  iri: "/core-api/chats/1",
  name: "General",
  type: "general",
  organizationId: 5,
  organizationIri: "/core-api/organizations/5",
  chatMembers: [],
}

describe("ListUserOrganizationChatsUseCase", () => {
  it("delegates valid params to the gateway", async () => {
    const gateway = createMockGateway({
      listUserOrganizationChats: vi.fn().mockResolvedValue(ok([sampleChat])),
    })
    const useCase = new ListUserOrganizationChatsUseCase(gateway)

    const result = await useCase.execute({
      organizationId: 5,
      memberUserId: 10,
    })

    expect(gateway.listUserOrganizationChats).toHaveBeenCalledWith({
      organizationId: 5,
      memberUserId: 10,
    })
    expect(result).toEqual(ok([sampleChat]))
  })

  it("rejects non-positive organizationId or memberUserId without calling gateway", async () => {
    const gateway = createMockGateway()
    const useCase = new ListUserOrganizationChatsUseCase(gateway)

    const result = await useCase.execute({
      organizationId: 0,
      memberUserId: 10,
    })

    expect(gateway.listUserOrganizationChats).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("not_found")
    }
  })
})
