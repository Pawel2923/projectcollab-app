import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { ok } from "@/shared/result"
import type { Chat, ChatRoleValue } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { RemoveChatMemberUseCase } from "./remove-chat-member.use-case"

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

function makeGroupChat(actorRole: ChatRoleValue = "CREATOR"): Chat {
  return {
    id: 22,
    iri: "/core-api/chats/22",
    name: "Core Devs",
    type: "group",
    organizationId: 1,
    organizationIri: "/core-api/organizations/1",
    chatMembers: [
      {
        id: 101,
        chatIri: "/core-api/chats/22",
        member: { id: 42, email: "creator@example.com", username: "Creator" },
        role: actorRole,
        joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
      },
      {
        id: 102,
        chatIri: "/core-api/chats/22",
        member: { id: 7, email: "bob@example.com", username: "Bob" },
        role: "MEMBER",
        joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
      },
    ],
  }
}

describe("RemoveChatMemberUseCase", () => {
  it("removes a group chat participant when executed by the group chat CREATOR", async () => {
    const gateway = createMockGateway({
      removeMember: vi.fn().mockResolvedValue(ok(undefined)),
    })
    const useCase = new RemoveChatMemberUseCase(gateway)

    const result = await useCase.execute({
      chat: makeGroupChat("CREATOR"),
      actorUserId: 42,
      chatMemberId: 102,
    })

    expect(gateway.removeMember).toHaveBeenCalledWith({
      chatMemberId: 102,
    })
    expect(result).toEqual(ok(undefined))
  })

  it("returns forbidden when actor is not the group chat CREATOR", async () => {
    for (const role of ["ADMIN", "MODERATOR", "MEMBER"] as const) {
      const gateway = createMockGateway()
      const useCase = new RemoveChatMemberUseCase(gateway)

      const result = await useCase.execute({
        chat: makeGroupChat(role),
        actorUserId: 42,
        chatMemberId: 102,
      })

      expect(gateway.removeMember).not.toHaveBeenCalled()
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("forbidden")
      }
    }
  })

  it("prevents the group chat CREATOR from removing themselves", async () => {
    const gateway = createMockGateway()
    const useCase = new RemoveChatMemberUseCase(gateway)

    const result = await useCase.execute({
      chat: makeGroupChat("CREATOR"),
      actorUserId: 42,
      chatMemberId: 101,
    })

    expect(gateway.removeMember).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("forbidden")
    }
  })

  it("returns not_found when the target chatMemberId is not in the chat", async () => {
    const gateway = createMockGateway()
    const useCase = new RemoveChatMemberUseCase(gateway)

    const result = await useCase.execute({
      chat: makeGroupChat("CREATOR"),
      actorUserId: 42,
      chatMemberId: 9999,
    })

    expect(gateway.removeMember).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe("not_found")
    }
  })
})
