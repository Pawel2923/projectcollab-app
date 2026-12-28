import type { UtcIsoString } from "@/shared/datetime"
import { ok, type Result } from "@/shared/result"
import type { ChatError } from "../../domain/errors/chat-error"
import type {
  InitialChatMessagesBatch,
  OlderChatMessagesBatch,
} from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import {
  calculateRemainingOlderMessages,
  getLocalCalendarDayBounds,
  getStartOfLocalDayIso,
  orderMessagesChronologically,
} from "../../domain/services/chat-messages"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

export class ListChatMessagesUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async executeInitialToday(
    chatId: number,
    referenceDate: Date = new Date()
  ): Promise<Result<InitialChatMessagesBatch, ChatError>> {
    const startOfTodayIso = getStartOfLocalDayIso(referenceDate)

    const [messagesResult, countResult] = await Promise.all([
      this.gateway.listMessages({
        chatId,
        createdAfterIso: startOfTodayIso,
      }),
      this.gateway.countMessages(chatId),
    ])

    if (!messagesResult.ok) {
      return messagesResult
    }
    if (!countResult.ok) {
      return countResult
    }

    const orderedMessages = orderMessagesChronologically(messagesResult.value)
    const remainingOlderMessages = calculateRemainingOlderMessages(
      countResult.value,
      orderedMessages.length
    )

    return ok(
      Object.freeze({
        messages: Object.freeze(orderedMessages),
        remainingOlderMessages,
        oldestLoadedDateIso: startOfTodayIso,
      })
    )
  }

  public async executeOlderDay(
    chatId: number,
    oldestLoadedDateIso: UtcIsoString
  ): Promise<Result<OlderChatMessagesBatch, ChatError>> {
    const probeResult = await this.gateway.probeOlderMessages({
      chatId,
      strictlyBeforeIso: oldestLoadedDateIso,
    })

    if (!probeResult.ok) {
      return probeResult
    }

    const { latestMessage, totalOlderMessages } = probeResult.value
    if (latestMessage === null || totalOlderMessages <= 0) {
      return ok(
        Object.freeze({
          messages: Object.freeze([]),
          remainingOlderMessages: 0,
          oldestLoadedDateIso,
        })
      )
    }

    const { startOfDayIso, endOfDayIso } = getLocalCalendarDayBounds(
      latestMessage.createdAt
    )

    const dayMessagesResult = await this.gateway.listMessages({
      chatId,
      createdAfterIso: startOfDayIso,
      createdBeforeIso: endOfDayIso,
    })

    if (!dayMessagesResult.ok) {
      return dayMessagesResult
    }

    const orderedMessages = orderMessagesChronologically(
      dayMessagesResult.value
    )
    const remainingOlderMessages = calculateRemainingOlderMessages(
      totalOlderMessages,
      orderedMessages.length
    )

    return ok(
      Object.freeze({
        messages: Object.freeze(orderedMessages),
        remainingOlderMessages,
        oldestLoadedDateIso: startOfDayIso,
      })
    )
  }
}

export const listChatMessagesUseCase = new ListChatMessagesUseCase()
