import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import type { Chat, ChatMember } from "../models/chat"
import {
  buildDirectChatInternalName,
  categorizeOrganizationChats,
  getChatDisplayName,
  getDirectChatOtherParticipants,
  isDefaultGeneralChatName,
  isGeneratedDirectChatName,
} from "./chat-naming"

function makeMember(
  userId: number,
  email: string,
  username?: string
): ChatMember {
  return {
    id: userId * 10,
    chatIri: "/core-api/chats/1",
    member: { id: userId, email, username },
    role: "MEMBER",
    joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
  }
}

function makeChat(overrides: Partial<Chat>): Chat {
  return {
    id: 1,
    iri: "/core-api/chats/1",
    name: "General",
    type: "general",
    organizationId: 10,
    organizationIri: "/core-api/organizations/10",
    chatMembers: [],
    ...overrides,
  }
}

describe("chat-naming domain service", () => {
  describe("buildDirectChatInternalName", () => {
    it("produces the same deterministic key regardless of participant argument order", () => {
      expect(buildDirectChatInternalName(42, 7)).toBe("__dm__:7:42")
      expect(buildDirectChatInternalName(7, 42)).toBe("__dm__:7:42")
    })
  })

  describe("isGeneratedDirectChatName", () => {
    it("identifies empty strings and __dm__ internal keys as generated", () => {
      expect(isGeneratedDirectChatName("")).toBe(true)
      expect(isGeneratedDirectChatName("   ")).toBe(true)
      expect(isGeneratedDirectChatName("__dm__:7:42")).toBe(true)
      expect(isGeneratedDirectChatName("__dm__:7:42:extra")).toBe(true)
      expect(isGeneratedDirectChatName("Project Alpha")).toBe(false)
      expect(isGeneratedDirectChatName("General")).toBe(false)
    })
  })

  describe("getDirectChatOtherParticipants & getChatDisplayName", () => {
    it("returns other participant username or email for auto-named or unnamed direct chats", () => {
      const dmAuto = makeChat({
        id: 2,
        name: "__dm__:7:42",
        type: "direct",
        chatMembers: [
          makeMember(42, "me@example.com", "Me"),
          makeMember(7, "bob@example.com", "Bob Builder"),
        ],
      })
      const dmUnnamed = makeChat({
        id: 3,
        name: "",
        type: "direct",
        chatMembers: [
          makeMember(42, "me@example.com", "Me"),
          makeMember(8, "carol@example.com"),
        ],
      })

      expect(getDirectChatOtherParticipants(dmAuto, 42)).toEqual([
        { id: 7, email: "bob@example.com", username: "Bob Builder" },
      ])
      expect(getChatDisplayName(dmAuto, 42)).toBe("Bob Builder")
      expect(getChatDisplayName(dmUnnamed, 42)).toBe("carol@example.com")
    })

    it("preserves explicit custom names on direct, group, and general chats", () => {
      const namedDm = makeChat({
        id: 4,
        name: "1:1 Sync",
        type: "direct",
        chatMembers: [
          makeMember(42, "me@example.com", "Me"),
          makeMember(7, "bob@example.com", "Bob Builder"),
        ],
      })
      const group = makeChat({ id: 5, name: "Frontend Team", type: "group" })
      const general = makeChat({ id: 1, name: "Ogólny", type: "general" })

      expect(getChatDisplayName(namedDm, 42)).toBe("1:1 Sync")
      expect(getChatDisplayName(group, 42)).toBe("Frontend Team")
      expect(getChatDisplayName(general, 42)).toBe("Ogólny")
    })

    it("localizes default general chat names when generalChatLabel is provided while keeping custom general names", () => {
      const plGeneral = makeChat({ id: 1, name: "Ogólny", type: "general" })
      const keyGeneral = makeChat({ id: 2, name: "general", type: "general" })
      const customGeneral = makeChat({
        id: 3,
        name: "Announcements",
        type: "general",
      })

      expect(isDefaultGeneralChatName("Ogólny")).toBe(true)
      expect(isDefaultGeneralChatName("general")).toBe(true)
      expect(isDefaultGeneralChatName("General")).toBe(true)
      expect(isDefaultGeneralChatName("Announcements")).toBe(false)

      expect(getChatDisplayName(plGeneral, 42, "General")).toBe("General")
      expect(getChatDisplayName(keyGeneral, 42, "Ogólny")).toBe("Ogólny")
      expect(getChatDisplayName(customGeneral, 42, "General")).toBe(
        "Announcements"
      )

      const filteredEnglish = categorizeOrganizationChats(
        [plGeneral],
        42,
        "gen",
        "General"
      )
      expect(filteredEnglish.general.map((c) => c.id)).toEqual([1])
    })

    it("joins up to 3 other participants with ellipsis when more exist", () => {
      const multiDm = makeChat({
        id: 6,
        name: "",
        type: "direct",
        chatMembers: [
          makeMember(1, "me@example.com", "Me"),
          makeMember(2, "a@example.com", "Alice"),
          makeMember(3, "b@example.com", "Bob"),
          makeMember(4, "c@example.com", "Carol"),
          makeMember(5, "d@example.com", "Dave"),
        ],
      })

      expect(getChatDisplayName(multiDm, 1)).toBe("Alice, Bob, Carol...")
    })
  })

  describe("categorizeOrganizationChats", () => {
    it("groups chats into general, direct, and group sorted by display name and filters by query", () => {
      const general = makeChat({ id: 1, name: "General", type: "general" })
      const dmCarol = makeChat({
        id: 2,
        name: "__dm__:8:42",
        type: "direct",
        chatMembers: [
          makeMember(42, "me@example.com", "Me"),
          makeMember(8, "carol@example.com", "Carol"),
        ],
      })
      const dmAlice = makeChat({
        id: 3,
        name: "__dm__:5:42",
        type: "direct",
        chatMembers: [
          makeMember(42, "me@example.com", "Me"),
          makeMember(5, "alice@example.com", "Alice"),
        ],
      })
      const groupZeta = makeChat({ id: 4, name: "Zeta", type: "group" })
      const groupAlpha = makeChat({ id: 5, name: "Alpha", type: "group" })

      const allGrouped = categorizeOrganizationChats(
        [groupZeta, dmCarol, general, groupAlpha, dmAlice],
        42
      )

      expect(allGrouped.general.map((c) => c.id)).toEqual([1])
      expect(allGrouped.direct.map((c) => c.id)).toEqual([3, 2])
      expect(allGrouped.group.map((c) => c.id)).toEqual([5, 4])

      const filtered = categorizeOrganizationChats(
        [groupZeta, dmCarol, general, groupAlpha, dmAlice],
        42,
        "ali"
      )
      expect(filtered.general).toEqual([])
      expect(filtered.direct.map((c) => c.id)).toEqual([3])
      expect(filtered.group).toEqual([])
    })
  })
})
