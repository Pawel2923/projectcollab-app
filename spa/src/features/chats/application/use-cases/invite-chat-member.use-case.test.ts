import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { ok } from "@/shared/result"
import type { Chat, ChatRoleValue } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { InviteChatMemberUseCase } from "./invite-chat-member.use-case"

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

function makeChat(
  inviterRole: ChatRoleValue,
  type: Chat["type"] = "group"
): Chat {
  return {
    id: 22,
    iri: "/core-api/chats/22",
    name: "Core Devs",
    type,
    organizationId: 1,
    organizationIri: "/core-api/organizations/1",
    chatMembers: [
      {
        id: 1,
        chatIri: "/core-api/chats/22",
        member: { id: 42, email: "me@example.com", username: "Me" },
        role: inviterRole,
        joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
      },
      {
        id: 2,
        chatIri: "/core-api/chats/22",
        member: { id: 7, email: "bob@example.com", username: "Bob" },
        role: "MEMBER",
        joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
      },
    ],
  }
}

describe("InviteChatMemberUseCase", () => {
  it("allows any group chat participant including regular MEMBER to invite an organization member", async () => {
    for (const role of ["CREATOR", "ADMIN", "MODERATOR", "MEMBER"] as const) {
      const gateway = createMockGateway({
        inviteMember: vi.fn().mockResolvedValue(ok(undefined)),
      })
      const useCase = new InviteChatMemberUseCase(gateway)

      const result = await useCase.execute({
        chat: makeChat(role),
        inviterUserId: 42,
        targetUserId: 8,
        targetUserIri: "/core-api/users/8",
      })

      expect(gateway.inviteMember).toHaveBeenCalledWith({
        chatIri: "/core-api/chats/22",
        memberUserIri: "/core-api/users/8",
      })
      expect(result).toEqual(ok(undefined))
    }
  })

  it("returns forbidden when inviter is not a participant or chat is not a group chat", async () => {
    const gateway = createMockGateway()
    const useCase = new InviteChatMemberUseCase(gateway)

    const nonParticipantResult = await useCase.execute({
      chat: makeChat("MEMBER"),
      inviterUserId: 999,
      targetUserId: 8,
      targetUserIri: "/core-api/users/8",
    })
    expect(nonParticipantResult.ok).toBe(false)
    if (!nonParticipantResult.ok) {
      expect(nonParticipantResult.error.kind).toBe("forbidden")
    }

    const directChatResult = await useCase.execute({
      chat: makeChat("CREATOR", "direct"),
      inviterUserId: 42,
      targetUserId: 8,
      targetUserIri: "/core-api/users/8",
    })
    expect(directChatResult.ok).toBe(false)
    if (!directChatResult.ok) {
      expect(directChatResult.error.kind).toBe("forbidden")
    }
    expect(gateway.inviteMember).not.toHaveBeenCalled()
  })

  it("returns member_already_in_chat when target user is already a chat member", async () => {
    const gateway = createMockGateway()
    const useCase = new InviteChatMemberUseCase(gateway)

    const result = await useCase.execute({
      chat: makeChat("MEMBER"),
      inviterUserId: 42,
      targetUserId: 7,
      targetUserIri: "/core-api/users/7",
    })

    expect(gateway.inviteMember).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe("member_already_in_chat")
  })
})
