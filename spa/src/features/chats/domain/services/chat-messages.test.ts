import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import type { ChatMessage } from "../models/chat"
import {
  calculateRemainingOlderMessages,
  canDeleteMessage,
  canEditMessage,
  canReplyToMessage,
  collectUnresolvedParentIris,
  getLocalCalendarDayBounds,
  getStartOfLocalDayIso,
  isMessageEdited,
  isOwnMessage,
  isSameSenderGroup,
  isSystemMessage,
  orderMessagesChronologically,
  prependOlderMessages,
  shouldShowDateSeparator,
  truncateReplySnippet,
  upsertChatMessage,
} from "./chat-messages"

function makeMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  const id = overrides.id ?? 1
  return {
    id,
    iri: overrides.iri ?? `/core-api/messages/${id}`,
    chatIri: "/core-api/chats/5",
    content: `Message ${id}`,
    sender: { id: 10, email: "alice@example.com", username: "Alice" },
    createdAt: "2026-12-03T10:00:00Z" as UtcIsoString,
    updatedAt: null,
    isDeleted: false,
    parentIri: null,
    ...overrides,
  }
}

describe("chat-messages domain service", () => {
  describe("orderMessagesChronologically", () => {
    it("orders messages oldest-first and deduplicates by id", () => {
      const m3 = makeMessage({
        id: 3,
        createdAt: "2026-12-03T12:00:00Z" as UtcIsoString,
      })
      const m1 = makeMessage({
        id: 1,
        createdAt: "2026-12-03T08:00:00Z" as UtcIsoString,
      })
      const m2 = makeMessage({
        id: 2,
        createdAt: "2026-12-03T10:00:00Z" as UtcIsoString,
      })
      const m2Duplicate = makeMessage({
        id: 2,
        content: "Updated duplicate",
        createdAt: "2026-12-03T10:00:00Z" as UtcIsoString,
      })

      const ordered = orderMessagesChronologically([m3, m2, m1, m2Duplicate])

      expect(ordered.map((m) => m.id)).toEqual([1, 2, 3])
      expect(ordered[1]?.content).toBe("Updated duplicate")
    })

    it("breaks equal timestamp ties by numeric id ascending", () => {
      const m2 = makeMessage({
        id: 20,
        createdAt: "2026-12-03T10:00:00Z" as UtcIsoString,
      })
      const m1 = makeMessage({
        id: 19,
        createdAt: "2026-12-03T10:00:00Z" as UtcIsoString,
      })

      expect(orderMessagesChronologically([m2, m1]).map((m) => m.id)).toEqual([
        19, 20,
      ])
    })
  })

  describe("prependOlderMessages", () => {
    it("prepends older messages in chronological order while deduplicating existing ids", () => {
      const todayMsg = makeMessage({
        id: 10,
        createdAt: "2026-12-03T09:00:00Z" as UtcIsoString,
      })
      const olderLatest = makeMessage({
        id: 9,
        createdAt: "2026-12-01T15:00:00Z" as UtcIsoString,
      })
      const olderEarliest = makeMessage({
        id: 8,
        createdAt: "2026-12-01T11:00:00Z" as UtcIsoString,
      })

      const merged = prependOlderMessages(
        [todayMsg],
        [olderLatest, todayMsg, olderEarliest]
      )

      expect(merged.map((m) => m.id)).toEqual([8, 9, 10])
    })
  })

  describe("upsertChatMessage", () => {
    it("appends a new message when its id is not yet present", () => {
      const existing = [makeMessage({ id: 1 })]
      const incoming = makeMessage({ id: 2, content: "New live message" })

      const updated = upsertChatMessage(existing, incoming)

      expect(updated.map((m) => m.id)).toEqual([1, 2])
    })

    it("replaces an existing message in place when id matches (edits or soft deletes)", () => {
      const existing = [
        makeMessage({ id: 1, content: "First" }),
        makeMessage({ id: 2, content: "Second", isDeleted: false }),
      ]
      const deletedIncoming = makeMessage({
        id: 2,
        content: "Second",
        isDeleted: true,
      })

      const updated = upsertChatMessage(existing, deletedIncoming)

      expect(updated).toHaveLength(2)
      expect(updated[1]?.isDeleted).toBe(true)
    })
  })

  describe("pagination & calendar day bounds", () => {
    it("clamps remaining older messages at zero", () => {
      expect(calculateRemainingOlderMessages(10, 3)).toBe(7)
      expect(calculateRemainingOlderMessages(5, 5)).toBe(0)
      expect(calculateRemainingOlderMessages(2, 5)).toBe(0)
      expect(calculateRemainingOlderMessages(0, 0)).toBe(0)
    })

    it("computes local start of day and full local calendar day bounds", () => {
      const ref = new Date(2026, 11, 3, 14, 35, 22, 500)
      const startIso = getStartOfLocalDayIso(ref)
      const parsedStart = new Date(startIso)

      expect(parsedStart.getFullYear()).toBe(2026)
      expect(parsedStart.getMonth()).toBe(11)
      expect(parsedStart.getDate()).toBe(3)
      expect(parsedStart.getHours()).toBe(0)
      expect(parsedStart.getMinutes()).toBe(0)
      expect(parsedStart.getSeconds()).toBe(0)
      expect(parsedStart.getMilliseconds()).toBe(0)

      const bounds = getLocalCalendarDayBounds(
        new Date(2026, 10, 15, 16, 20, 0).toISOString() as UtcIsoString
      )
      const startDate = new Date(bounds.startOfDayIso)
      const endDate = new Date(bounds.endOfDayIso)

      expect(startDate.getFullYear()).toBe(2026)
      expect(startDate.getMonth()).toBe(10)
      expect(startDate.getDate()).toBe(15)
      expect(startDate.getHours()).toBe(0)
      expect(startDate.getMinutes()).toBe(0)
      expect(startDate.getSeconds()).toBe(0)
      expect(startDate.getMilliseconds()).toBe(0)

      expect(endDate.getFullYear()).toBe(2026)
      expect(endDate.getMonth()).toBe(10)
      expect(endDate.getDate()).toBe(15)
      expect(endDate.getHours()).toBe(23)
      expect(endDate.getMinutes()).toBe(59)
      expect(endDate.getSeconds()).toBe(59)
      expect(endDate.getMilliseconds()).toBe(999)
    })
  })

  describe("reply & delete eligibility", () => {
    it("allows replying only to non-deleted top-level messages", () => {
      expect(canReplyToMessage(makeMessage())).toBe(true)
      expect(canReplyToMessage(makeMessage({ isDeleted: true }))).toBe(false)
      expect(
        canReplyToMessage(makeMessage({ parentIri: "/core-api/messages/1" }))
      ).toBe(false)
    })

    it("allows deleting only own non-deleted messages", () => {
      const own = makeMessage({
        sender: { id: 42, email: "me@example.com", username: "Me" },
      })
      const ownDeleted = makeMessage({
        sender: { id: 42, email: "me@example.com", username: "Me" },
        isDeleted: true,
      })
      const other = makeMessage({
        sender: { id: 99, email: "other@example.com", username: "Other" },
      })

      expect(isOwnMessage(own, 42)).toBe(true)
      expect(isOwnMessage(other, 42)).toBe(false)
      expect(canDeleteMessage(own, 42)).toBe(true)
      expect(canDeleteMessage(ownDeleted, 42)).toBe(false)
      expect(canDeleteMessage(other, 42)).toBe(false)
    })

    it("allows editing only own non-deleted messages and detects edited status excluding deleted messages", () => {
      const own = makeMessage({
        sender: { id: 42, email: "me@example.com", username: "Me" },
        updatedAt: null,
      })
      const ownEdited = makeMessage({
        sender: { id: 42, email: "me@example.com", username: "Me" },
        updatedAt: "2026-12-03T10:05:00Z" as UtcIsoString,
      })
      const ownDeleted = makeMessage({
        sender: { id: 42, email: "me@example.com", username: "Me" },
        updatedAt: "2026-12-03T10:06:00Z" as UtcIsoString,
        isDeleted: true,
      })
      const other = makeMessage({
        sender: { id: 99, email: "other@example.com", username: "Other" },
      })

      expect(canEditMessage(own, 42)).toBe(true)
      expect(canEditMessage(ownEdited, 42)).toBe(true)
      expect(canEditMessage(ownDeleted, 42)).toBe(false)
      expect(canEditMessage(other, 42)).toBe(false)

      expect(isMessageEdited(own)).toBe(false)
      expect(isMessageEdited(ownEdited)).toBe(true)
      expect(isMessageEdited(ownDeleted)).toBe(false)
    })

    it("treats system messages as non-editable, non-deletable, non-replyable, and ungrouped", () => {
      const regularOwn = makeMessage({
        id: 1,
        sender: { id: 42, email: "me@example.com", username: "Me" },
      })
      const systemMsg = makeMessage({
        id: 2,
        sender: { id: 42, email: "me@example.com", username: "Me" },
        systemMessage: {
          kind: "member_joined",
          targetDisplayName: "Carol Danvers",
        },
      })
      const followUpOwn = makeMessage({
        id: 3,
        sender: { id: 42, email: "me@example.com", username: "Me" },
      })

      expect(isSystemMessage(regularOwn)).toBe(false)
      expect(isSystemMessage(systemMsg)).toBe(true)
      expect(canReplyToMessage(systemMsg)).toBe(false)
      expect(canEditMessage(systemMsg, 42)).toBe(false)
      expect(canDeleteMessage(systemMsg, 42)).toBe(false)
      expect(isSameSenderGroup(systemMsg, regularOwn)).toBe(false)
      expect(isSameSenderGroup(followUpOwn, systemMsg)).toBe(false)
    })
  })

  describe("date separator & sender grouping", () => {
    it("shows date separator for first message or when local calendar day changes", () => {
      const day1Early = makeMessage({
        id: 1,
        createdAt: new Date(2026, 11, 2, 9, 0, 0).toISOString() as UtcIsoString,
      })
      const day1Late = makeMessage({
        id: 2,
        createdAt: new Date(
          2026,
          11,
          2,
          22,
          30,
          0
        ).toISOString() as UtcIsoString,
      })
      const day2Morning = makeMessage({
        id: 3,
        createdAt: new Date(
          2026,
          11,
          3,
          8,
          15,
          0
        ).toISOString() as UtcIsoString,
      })

      expect(shouldShowDateSeparator(day1Early, undefined)).toBe(true)
      expect(shouldShowDateSeparator(day1Late, day1Early)).toBe(false)
      expect(shouldShowDateSeparator(day2Morning, day1Late)).toBe(true)
    })

    it("groups consecutive messages from the same sender on the same day, and resets across date separators or different senders", () => {
      const aliceDay1A = makeMessage({
        id: 1,
        sender: { id: 10, email: "alice@example.com", username: "Alice" },
        createdAt: new Date(
          2026,
          11,
          2,
          10,
          0,
          0
        ).toISOString() as UtcIsoString,
      })
      const aliceDay1B = makeMessage({
        id: 2,
        sender: { id: 10, email: "alice@example.com", username: "Alice" },
        createdAt: new Date(
          2026,
          11,
          2,
          10,
          5,
          0
        ).toISOString() as UtcIsoString,
      })
      const bobDay1 = makeMessage({
        id: 3,
        sender: { id: 20, email: "bob@example.com", username: "Bob" },
        createdAt: new Date(
          2026,
          11,
          2,
          10,
          6,
          0
        ).toISOString() as UtcIsoString,
      })
      const bobDay2 = makeMessage({
        id: 4,
        sender: { id: 20, email: "bob@example.com", username: "Bob" },
        createdAt: new Date(2026, 11, 3, 8, 0, 0).toISOString() as UtcIsoString,
      })

      expect(isSameSenderGroup(aliceDay1A, undefined)).toBe(false)
      expect(isSameSenderGroup(aliceDay1B, aliceDay1A)).toBe(true)
      expect(isSameSenderGroup(bobDay1, aliceDay1B)).toBe(false)
      expect(isSameSenderGroup(bobDay2, bobDay1)).toBe(false)
    })
  })

  describe("collectUnresolvedParentIris", () => {
    it("skips parents already in loaded messages or previously attempted and deduplicates remaining iris", () => {
      const loadedParent = makeMessage({
        id: 1,
        iri: "/core-api/messages/1",
      })
      const replyToLoaded = makeMessage({
        id: 2,
        parentIri: "/core-api/messages/1",
      })
      const replyToExternalA = makeMessage({
        id: 3,
        parentIri: "/core-api/messages/99",
      })
      const replyToExternalADup = makeMessage({
        id: 4,
        parentIri: "/core-api/messages/99",
      })
      const replyToAttempted = makeMessage({
        id: 5,
        parentIri: "/core-api/messages/77",
      })

      const unresolved = collectUnresolvedParentIris(
        [
          loadedParent,
          replyToLoaded,
          replyToExternalA,
          replyToExternalADup,
          replyToAttempted,
        ],
        new Set(["/core-api/messages/77"])
      )

      expect(unresolved).toEqual(["/core-api/messages/99"])
    })
  })

  describe("truncateReplySnippet", () => {
    it("returns full text when within limit and appends ellipsis when longer", () => {
      expect(truncateReplySnippet("Short", 10)).toBe("Short")
      expect(truncateReplySnippet("ExactlyTen", 10)).toBe("ExactlyTen")
      expect(truncateReplySnippet("Hello world from chat", 10)).toBe(
        "Hello worl..."
      )
    })
  })
})
