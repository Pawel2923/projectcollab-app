import { describe, expect, it, vi } from "vitest"
import { err, ok } from "@/shared/result"
import { createForbiddenChatError } from "../../domain/errors/chat-error"
import type { Chat } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { GetOrganizationGeneralChatUseCase } from "./get-organization-general-chat.use-case"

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

function makeChat(overrides: Partial<Chat>): Chat {
  return {
    id: 1,
    iri: "/core-api/chats/1",
    name: "General",
    type: "general",
    organizationId: 5,
    organizationIri: "/core-api/organizations/5",
    chatMembers: [],
    ...overrides,
  }
}

describe("GetOrganizationGeneralChatUseCase", () => {
  it("returns the general chat from the user's organization chats", async () => {
    const gateway = createMockGateway()
    const general = makeChat({ id: 2, type: "general", name: "General" })
    vi.mocked(gateway.listUserOrganizationChats).mockResolvedValue(
      ok([makeChat({ id: 1, type: "direct", name: "DM" }), general])
    )

    const useCase = new GetOrganizationGeneralChatUseCase(gateway)
    const result = await useCase.execute({
      organizationId: 5,
      memberUserId: 10,
    })

    expect(gateway.listUserOrganizationChats).toHaveBeenCalledWith({
      organizationId: 5,
      memberUserId: 10,
    })
    expect(result).toEqual(ok(general))
  })

  it("returns null when the organization has no general chat for the user", async () => {
    const gateway = createMockGateway()
    vi.mocked(gateway.listUserOrganizationChats).mockResolvedValue(
      ok([makeChat({ id: 1, type: "group", name: "Design" })])
    )

    const useCase = new GetOrganizationGeneralChatUseCase(gateway)
    const result = await useCase.execute({
      organizationId: 5,
      memberUserId: 10,
    })

    expect(result).toEqual(ok(null))
  })

  it("propagates gateway errors", async () => {
    const gateway = createMockGateway()
    const error = createForbiddenChatError("Access denied")
    vi.mocked(gateway.listUserOrganizationChats).mockResolvedValue(err(error))

    const useCase = new GetOrganizationGeneralChatUseCase(gateway)
    const result = await useCase.execute({
      organizationId: 5,
      memberUserId: 10,
    })

    expect(result).toEqual(err(error))
  })
})
