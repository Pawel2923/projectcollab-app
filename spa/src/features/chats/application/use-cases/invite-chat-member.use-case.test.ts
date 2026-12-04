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

function makeGroupChat(inviterRole: ChatRoleValue): Chat {
  return {
    id: 22,
    iri: "/core-api/chats/22",
    name: "Core Devs",
    type: "group",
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
  it("invites a new member when inviter has CREATOR, ADMIN, or MODERATOR role on a group chat", async () => {
    const gateway = createMockGateway({
      inviteMember: vi.fn().mockResolvedValue(ok(undefined)),
    })
    const useCase = new InviteChatMemberUseCase(gateway)

    const result = await useCase.execute({
      chat: makeGroupChat("CREATOR"),
      inviterUserId: 42,
      targetUserId: 8,
      targetUserIri: "/core-api/users/8",
    })

    expect(gateway.inviteMember).toHaveBeenCalledWith({
      chatIri: "/core-api/chats/22",
      memberUserIri: "/core-api/users/8",
    })
    expect(result).toEqual(ok(undefined))
  })

  it("returns forbidden when inviter is only a regular MEMBER", async () => {
    const gateway = createMockGateway()
    const useCase = new InviteChatMemberUseCase(gateway)

    const result = await useCase.execute({
      chat: makeGroupChat("MEMBER"),
      inviterUserId: 42,
      targetUserId: 8,
      targetUserIri: "/core-api/users/8",
    })

    expect(gateway.inviteMember).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe("forbidden")
  })

  it("returns member_already_in_chat when target user is already a chat member", async () => {
    const gateway = createMockGateway()
    const useCase = new InviteChatMemberUseCase(gateway)

    const result = await useCase.execute({
      chat: makeGroupChat("ADMIN"),
      inviterUserId: 42,
      targetUserId: 7,
      targetUserIri: "/core-api/users/7",
    })

    expect(gateway.inviteMember).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe("member_already_in_chat")
  })
})
