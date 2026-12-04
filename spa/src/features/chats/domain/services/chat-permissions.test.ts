import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import type {
  Chat,
  ChatParticipantCandidate,
  ChatRoleValue,
} from "../models/chat"
import {
  canInviteMembersToChat,
  filterEligibleChatCandidates,
  filterInvitableChatCandidates,
  getUserChatRole,
} from "./chat-permissions"

function makeChatWithRole(
  type: Chat["type"],
  role: ChatRoleValue | null,
  memberIds: number[] = [42]
): Chat {
  return {
    id: 10,
    iri: "/core-api/chats/10",
    name: type === "group" ? "Core Team" : "Chat",
    type,
    organizationId: 1,
    organizationIri: "/core-api/organizations/1",
    chatMembers: memberIds.map((userId) => ({
      id: userId * 10,
      chatIri: "/core-api/chats/10",
      member: {
        id: userId,
        email: `user${userId}@example.com`,
        username: `User ${userId}`,
      },
      role: userId === 42 ? role : "MEMBER",
      joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
    })),
  }
}

describe("chat-permissions domain service", () => {
  describe("getUserChatRole", () => {
    it("returns the matching member role or null when not a member", () => {
      const chat = makeChatWithRole("group", "ADMIN", [42, 7])
      expect(getUserChatRole(chat, 42)).toBe("ADMIN")
      expect(getUserChatRole(chat, 7)).toBe("MEMBER")
      expect(getUserChatRole(chat, 99)).toBeNull()
    })
  })

  describe("canInviteMembersToChat", () => {
    it("grants invite permission on group chats to CREATOR, ADMIN, and MODERATOR only", () => {
      expect(
        canInviteMembersToChat(makeChatWithRole("group", "CREATOR"), 42)
      ).toBe(true)
      expect(
        canInviteMembersToChat(makeChatWithRole("group", "ADMIN"), 42)
      ).toBe(true)
      expect(
        canInviteMembersToChat(makeChatWithRole("group", "MODERATOR"), 42)
      ).toBe(true)
      expect(
        canInviteMembersToChat(makeChatWithRole("group", "MEMBER"), 42)
      ).toBe(false)
      expect(canInviteMembersToChat(makeChatWithRole("group", null), 42)).toBe(
        false
      )
    })

    it("denies invite permission on direct and general chats even for CREATOR", () => {
      expect(
        canInviteMembersToChat(makeChatWithRole("direct", "CREATOR"), 42)
      ).toBe(false)
      expect(
        canInviteMembersToChat(makeChatWithRole("general", "CREATOR"), 42)
      ).toBe(false)
    })
  })

  describe("candidate filtering", () => {
    const candidates: ChatParticipantCandidate[] = [
      {
        userId: 42,
        userIri: "/core-api/users/42",
        email: "me@example.com",
        username: "John Doe",
      },
      {
        userId: 7,
        userIri: "/core-api/users/7",
        email: "bob@example.com",
        username: "Bob Builder",
      },
      {
        userId: 8,
        userIri: "/core-api/users/8",
        email: "carol@example.com",
        username: "Carol Danvers",
      },
    ]

    it("excludes current user and filters by username or email", () => {
      expect(
        filterEligibleChatCandidates(candidates, 42).map((c) => c.userId)
      ).toEqual([7, 8])
      expect(
        filterEligibleChatCandidates(candidates, 42, "carol").map(
          (c) => c.userId
        )
      ).toEqual([8])
      expect(
        filterEligibleChatCandidates(candidates, 42, "BOB@").map(
          (c) => c.userId
        )
      ).toEqual([7])
    })

    it("excludes users already in the chat when filtering invitable candidates", () => {
      const chat = makeChatWithRole("group", "CREATOR", [42, 7])
      expect(
        filterInvitableChatCandidates(candidates, chat, 42).map((c) => c.userId)
      ).toEqual([8])
    })
  })
})
