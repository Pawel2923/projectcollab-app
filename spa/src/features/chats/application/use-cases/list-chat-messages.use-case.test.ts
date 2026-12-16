import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { err, ok } from "@/shared/result"
import { createUnexpectedChatError } from "../../domain/errors/chat-error"
import type { ChatMessage } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { ListChatMessagesUseCase } from "./list-chat-messages.use-case"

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

function makeMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  const id = overrides.id ?? 1
  return {
    id,
    iri: `/core-api/messages/${id}`,
    chatIri: "/core-api/chats/7",
    content: `Message ${id}`,
    sender: { id: 3, email: "alice@example.com", username: "Alice" },
    createdAt: "2026-12-03T10:00:00Z" as UtcIsoString,
    updatedAt: null,
    isDeleted: false,
    parentIri: null,
    ...overrides,
  }
}

describe("ListChatMessagesUseCase", () => {
  describe("executeInitialToday", () => {
    it("fetches today's messages and total count in parallel, orders chronologically, and computes remaining older messages", async () => {
      const gateway = createMockGateway()
      const newer = makeMessage({
        id: 20,
        createdAt: "2026-12-03T12:00:00Z" as UtcIsoString,
      })
      const older = makeMessage({
        id: 19,
        createdAt: "2026-12-03T08:30:00Z" as UtcIsoString,
      })
      vi.mocked(gateway.listMessages).mockResolvedValue(ok([newer, older]))
      vi.mocked(gateway.countMessages).mockResolvedValue(ok(9))

      const useCase = new ListChatMessagesUseCase(gateway)
      const refDate = new Date(2026, 11, 3, 15, 0, 0)
      const result = await useCase.executeInitialToday(7, refDate)

      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.messages.map((m) => m.id)).toEqual([19, 20])
        expect(result.value.remainingOlderMessages).toBe(7)
        const expectedStart = new Date(2026, 11, 3, 0, 0, 0, 0).toISOString()
        expect(result.value.oldestLoadedDateIso).toBe(expectedStart)
      }
    })

    it("returns remainingOlderMessages = 0 when all messages are from today or chat is empty", async () => {
      const gateway = createMockGateway()
      vi.mocked(gateway.listMessages).mockResolvedValue(ok([]))
      vi.mocked(gateway.countMessages).mockResolvedValue(ok(0))

      const useCase = new ListChatMessagesUseCase(gateway)
      const result = await useCase.executeInitialToday(7)

      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.messages).toEqual([])
        expect(result.value.remainingOlderMessages).toBe(0)
      }
    })

    it("returns an error when either initial call fails", async () => {
      const gateway = createMockGateway()
      const failure = createUnexpectedChatError("Network error")
      vi.mocked(gateway.listMessages).mockResolvedValue(err(failure))
      vi.mocked(gateway.countMessages).mockResolvedValue(ok(5))

      const useCase = new ListChatMessagesUseCase(gateway)
      const result = await useCase.executeInitialToday(7)

      expect(result).toEqual(err(failure))
    })
  })

  describe("executeOlderDay", () => {
    it("auto-skips empty calendar days by probing the latest older message and loading its full calendar day", async () => {
      const gateway = createMockGateway()
      const oldestLoadedDateIso = new Date(
        2026,
        11,
        3,
        0,
        0,
        0,
        0
      ).toISOString() as UtcIsoString

      const targetDayLate = makeMessage({
        id: 12,
        createdAt: new Date(
          2026,
          10,
          15,
          18,
          0,
          0
        ).toISOString() as UtcIsoString,
      })
      const targetDayEarly = makeMessage({
        id: 11,
        createdAt: new Date(
          2026,
          10,
          15,
          9,
          15,
          0
        ).toISOString() as UtcIsoString,
      })

      vi.mocked(gateway.probeOlderMessages).mockResolvedValue(
        ok({
          latestMessage: targetDayLate,
          totalOlderMessages: 5,
        })
      )
      vi.mocked(gateway.listMessages).mockResolvedValue(
        ok([targetDayLate, targetDayEarly])
      )

      const useCase = new ListChatMessagesUseCase(gateway)
      const result = await useCase.executeOlderDay(7, oldestLoadedDateIso)

      expect(gateway.probeOlderMessages).toHaveBeenCalledWith({
        chatId: 7,
        strictlyBeforeIso: oldestLoadedDateIso,
      })
      const expectedStart = new Date(2026, 10, 15, 0, 0, 0, 0).toISOString()
      const expectedEnd = new Date(2026, 10, 15, 23, 59, 59, 999).toISOString()
      expect(gateway.listMessages).toHaveBeenCalledWith({
        chatId: 7,
        createdAfterIso: expectedStart,
        createdBeforeIso: expectedEnd,
      })

      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.messages.map((m) => m.id)).toEqual([11, 12])
        expect(result.value.remainingOlderMessages).toBe(3)
        expect(result.value.oldestLoadedDateIso).toBe(expectedStart)
      }
    })

    it("returns remainingOlderMessages = 0 and skips day fetch when probe finds no older messages", async () => {
      const gateway = createMockGateway()
      const oldestLoadedDateIso = "2026-12-03T00:00:00.000Z" as UtcIsoString

      vi.mocked(gateway.probeOlderMessages).mockResolvedValue(
        ok({
          latestMessage: null,
          totalOlderMessages: 0,
        })
      )

      const useCase = new ListChatMessagesUseCase(gateway)
      const result = await useCase.executeOlderDay(7, oldestLoadedDateIso)

      expect(gateway.listMessages).not.toHaveBeenCalled()
      expect(result).toEqual(
        ok({
          messages: [],
          remainingOlderMessages: 0,
          oldestLoadedDateIso,
        })
      )
    })

    it("sets remainingOlderMessages to 0 when the loaded day contains all remaining older messages", async () => {
      const gateway = createMockGateway()
      const oldestLoadedDateIso = new Date(
        2026,
        11,
        3,
        0,
        0,
        0,
        0
      ).toISOString() as UtcIsoString

      const oldestMsg = makeMessage({
        id: 1,
        createdAt: new Date(2026, 9, 1, 12, 0, 0).toISOString() as UtcIsoString,
      })

      vi.mocked(gateway.probeOlderMessages).mockResolvedValue(
        ok({
          latestMessage: oldestMsg,
          totalOlderMessages: 1,
        })
      )
      vi.mocked(gateway.listMessages).mockResolvedValue(ok([oldestMsg]))

      const useCase = new ListChatMessagesUseCase(gateway)
      const result = await useCase.executeOlderDay(7, oldestLoadedDateIso)

      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.messages.map((m) => m.id)).toEqual([1])
        expect(result.value.remainingOlderMessages).toBe(0)
      }
    })
  })
})
