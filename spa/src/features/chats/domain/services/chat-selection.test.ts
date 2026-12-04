import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import type { Chat } from "../models/chat"
import {
  doesChatBelongToOrganization,
  findExistingDirectChat,
  findGeneralChat,
  parseChatId,
  removeOrganizationChat,
  selectDefaultChat,
  upsertOrganizationChat,
} from "./chat-selection"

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

describe("chat-selection domain service", () => {
  describe("parseChatId", () => {
    it("accepts positive integers and rejects zero, negatives, or non-numeric strings", () => {
      expect(parseChatId("42")).toBe(42)
      expect(parseChatId(7)).toBe(7)
      expect(parseChatId("0")).toBeNull()
      expect(parseChatId("-5")).toBeNull()
      expect(parseChatId("abc")).toBeNull()
      expect(parseChatId("12.3")).toBeNull()
      expect(parseChatId(null)).toBeNull()
    })
  })

  describe("findGeneralChat & selectDefaultChat", () => {
    it("returns the general chat when present among other chat types", () => {
      const directChat = makeChat({ id: 1, name: "DM", type: "direct" })
      const generalChat = makeChat({ id: 2, name: "General", type: "general" })
      const groupChat = makeChat({ id: 3, name: "Release", type: "group" })

      expect(findGeneralChat([directChat, generalChat, groupChat])).toBe(
        generalChat
      )
      expect(selectDefaultChat([directChat, generalChat, groupChat])).toBe(
        generalChat
      )
    })

    it("falls back to the first available chat when no general chat exists", () => {
      const directChat = makeChat({ id: 1, name: "DM", type: "direct" })
      const groupChat = makeChat({ id: 2, name: "Release", type: "group" })

      expect(findGeneralChat([directChat, groupChat])).toBeNull()
      expect(selectDefaultChat([directChat, groupChat])).toBe(directChat)
      expect(selectDefaultChat([])).toBeNull()
    })
  })

  describe("doesChatBelongToOrganization", () => {
    it("verifies organization ownership using organizationId", () => {
      const chat = makeChat({
        organizationId: 10,
        organizationIri: "/core-api/organizations/10",
      })
      expect(doesChatBelongToOrganization(chat, 10)).toBe(true)
      expect(doesChatBelongToOrganization(chat, 99)).toBe(false)
    })
  })

  describe("findExistingDirectChat", () => {
    it("finds an existing 1:1 direct chat matching the two user ids", () => {
      const dmWithBob = makeChat({
        id: 2,
        type: "direct",
        name: "__dm__:7:42",
        chatMembers: [
          {
            id: 1,
            chatIri: "/core-api/chats/2",
            member: { id: 42, email: "me@example.com" },
            role: "CREATOR",
            joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
          },
          {
            id: 2,
            chatIri: "/core-api/chats/2",
            member: { id: 7, email: "bob@example.com" },
            role: "MEMBER",
            joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
          },
        ],
      })
      const groupWithBob = makeChat({
        id: 3,
        type: "group",
        name: "Team",
        chatMembers: dmWithBob.chatMembers,
      })

      expect(findExistingDirectChat([groupWithBob, dmWithBob], 42, 7)).toBe(
        dmWithBob
      )
      expect(
        findExistingDirectChat([groupWithBob, dmWithBob], 42, 8)
      ).toBeNull()
    })
  })

  describe("upsertOrganizationChat", () => {
    it("updates an existing chat in place or appends a new chat", () => {
      const c1 = makeChat({ id: 1, name: "General" })
      const c2 = makeChat({ id: 2, name: "Core", type: "group" })
      const c2Updated = makeChat({ id: 2, name: "Core Renamed", type: "group" })

      expect(upsertOrganizationChat([c1], c2)).toEqual([c1, c2])
      expect(upsertOrganizationChat([c1, c2], c2Updated)).toEqual([
        c1,
        c2Updated,
      ])
    })
  })

  describe("removeOrganizationChat", () => {
    it("removes the matching chat by id without mutating the original list", () => {
      const c1 = makeChat({ id: 1, name: "General" })
      const c2 = makeChat({ id: 2, name: "Core", type: "group" })
      const original = [c1, c2]

      expect(removeOrganizationChat(original, 2)).toEqual([c1])
      expect(removeOrganizationChat(original, 999)).toEqual([c1, c2])
      expect(original).toHaveLength(2)
    })
  })
})
