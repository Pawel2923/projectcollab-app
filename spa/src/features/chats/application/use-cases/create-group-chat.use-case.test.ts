import { describe, expect, it, vi } from "vitest"
import { ok } from "@/shared/result"
import type { Chat } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { CreateGroupChatUseCase } from "./create-group-chat.use-case"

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

const existingGroup: Chat = {
  id: 22,
  iri: "/core-api/chats/22",
  name: "Core Devs",
  type: "group",
  organizationId: 1,
  organizationIri: "/core-api/organizations/1",
  chatMembers: [],
}

describe("CreateGroupChatUseCase", () => {
  it("trims name, deduplicates member emails excluding creator, and creates the group chat", async () => {
    const created: Chat = { ...existingGroup, id: 25, name: "Design Sync" }
    const gateway = createMockGateway({
      createChat: vi.fn().mockResolvedValue(ok(created)),
    })
    const useCase = new CreateGroupChatUseCase(gateway)

    const result = await useCase.execute({
      organizationId: 1,
      currentUserEmail: "me@example.com",
      name: "  Design Sync  ",
      memberEmails: [
        "me@example.com",
        "bob@example.com",
        "bob@example.com",
        "carol@example.com",
      ],
      existingChats: [existingGroup],
    })

    expect(gateway.createChat).toHaveBeenCalledWith({
      organizationId: 1,
      type: "group",
      name: "Design Sync",
      memberEmails: ["bob@example.com", "carol@example.com"],
    })
    expect(result).toEqual(ok(created))
  })

  it("returns chat_name_conflict when another chat in the organization already has the same name", async () => {
    const gateway = createMockGateway()
    const useCase = new CreateGroupChatUseCase(gateway)

    const result = await useCase.execute({
      organizationId: 1,
      currentUserEmail: "me@example.com",
      name: "Core Devs",
      memberEmails: ["bob@example.com"],
      existingChats: [existingGroup],
    })

    expect(gateway.createChat).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("chat_name_conflict")
    }
  })

  it("rejects empty name or empty member list after excluding creator", async () => {
    const gateway = createMockGateway()
    const useCase = new CreateGroupChatUseCase(gateway)

    const emptyName = await useCase.execute({
      organizationId: 1,
      currentUserEmail: "me@example.com",
      name: "   ",
      memberEmails: ["bob@example.com"],
      existingChats: [],
    })
    const noOtherMembers = await useCase.execute({
      organizationId: 1,
      currentUserEmail: "me@example.com",
      name: "Solo",
      memberEmails: ["me@example.com"],
      existingChats: [],
    })

    expect(gateway.createChat).not.toHaveBeenCalled()
    expect(emptyName.ok).toBe(false)
    if (!emptyName.ok) expect(emptyName.error.kind).toBe("validation_error")
    expect(noOtherMembers.ok).toBe(false)
    if (!noOtherMembers.ok)
      expect(noOtherMembers.error.kind).toBe("validation_error")
  })
})
