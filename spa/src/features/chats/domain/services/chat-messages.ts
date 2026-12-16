import { parseUtcInstant, type UtcIsoString } from "@/shared/datetime"
import type { ChatMessage } from "../models/chat"

export interface LocalCalendarDayBounds {
  readonly startOfDayIso: UtcIsoString
  readonly endOfDayIso: UtcIsoString
}

function getMessageTimestampMs(message: ChatMessage): number {
  const parsed = parseUtcInstant(message.createdAt)
  return parsed ? parsed.getTime() : 0
}

export function orderMessagesChronologically(
  messages: readonly ChatMessage[]
): readonly ChatMessage[] {
  const byId = new Map<number, ChatMessage>()
  for (const message of messages) {
    byId.set(message.id, message)
  }

  return Array.from(byId.values()).sort((a, b) => {
    const timeDiff = getMessageTimestampMs(a) - getMessageTimestampMs(b)
    if (timeDiff !== 0) {
      return timeDiff
    }
    return a.id - b.id
  })
}

export function prependOlderMessages(
  existing: readonly ChatMessage[],
  olderDayMessages: readonly ChatMessage[]
): readonly ChatMessage[] {
  if (olderDayMessages.length === 0) {
    return existing
  }

  const existingIds = new Set(existing.map((m) => m.id))
  const orderedOlder = orderMessagesChronologically(olderDayMessages).filter(
    (message) => !existingIds.has(message.id)
  )

  if (orderedOlder.length === 0) {
    return existing
  }

  return [...orderedOlder, ...existing]
}

export function upsertChatMessage(
  messages: readonly ChatMessage[],
  incoming: ChatMessage
): readonly ChatMessage[] {
  const existingIndex = messages.findIndex(
    (message) => message.id === incoming.id
  )
  if (existingIndex === -1) {
    return [...messages, incoming]
  }

  return messages.map((message, index) =>
    index === existingIndex ? incoming : message
  )
}

export function calculateRemainingOlderMessages(
  totalItems: number,
  loadedCount: number
): number {
  return Math.max(0, totalItems - loadedCount)
}

export function getStartOfLocalDayIso(referenceDate: Date): UtcIsoString {
  const start = new Date(referenceDate)
  start.setHours(0, 0, 0, 0)
  return start.toISOString() as UtcIsoString
}

export function getLocalCalendarDayBounds(
  instantIso: UtcIsoString | string
): LocalCalendarDayBounds {
  const parsed = parseUtcInstant(instantIso) ?? new Date(instantIso)

  const start = new Date(parsed)
  start.setHours(0, 0, 0, 0)

  const end = new Date(parsed)
  end.setHours(23, 59, 59, 999)

  return Object.freeze({
    startOfDayIso: start.toISOString() as UtcIsoString,
    endOfDayIso: end.toISOString() as UtcIsoString,
  })
}

export function isSystemMessage(message: ChatMessage): boolean {
  return message.systemMessage !== null && message.systemMessage !== undefined
}

export function isOwnMessage(
  message: ChatMessage,
  currentUserId: number
): boolean {
  return message.sender !== null && message.sender.id === currentUserId
}

export function canReplyToMessage(message: ChatMessage): boolean {
  return (
    !message.isDeleted &&
    !isSystemMessage(message) &&
    message.parentIri === null
  )
}

export function canDeleteMessage(
  message: ChatMessage,
  currentUserId: number
): boolean {
  return (
    !message.isDeleted &&
    !isSystemMessage(message) &&
    isOwnMessage(message, currentUserId)
  )
}

export function canEditMessage(
  message: ChatMessage,
  currentUserId: number
): boolean {
  return (
    !message.isDeleted &&
    !isSystemMessage(message) &&
    isOwnMessage(message, currentUserId)
  )
}

export function isMessageEdited(message: ChatMessage): boolean {
  return !message.isDeleted && message.updatedAt !== null
}

function isSameLocalCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function shouldShowDateSeparator(
  current: ChatMessage,
  previous: ChatMessage | undefined
): boolean {
  if (!previous) {
    return true
  }

  const currentDate = parseUtcInstant(current.createdAt)
  const previousDate = parseUtcInstant(previous.createdAt)
  if (!currentDate || !previousDate) {
    return false
  }

  return !isSameLocalCalendarDay(currentDate, previousDate)
}

export function isSameSenderGroup(
  current: ChatMessage,
  previous: ChatMessage | undefined
): boolean {
  if (!previous || shouldShowDateSeparator(current, previous)) {
    return false
  }

  if (isSystemMessage(current) || isSystemMessage(previous)) {
    return false
  }

  if (current.sender === null || previous.sender === null) {
    return false
  }

  return previous.sender.id === current.sender.id
}

export function collectUnresolvedParentIris(
  messages: readonly ChatMessage[],
  attemptedIris: ReadonlySet<string>
): readonly string[] {
  const loadedIris = new Set(messages.map((message) => message.iri))
  const unresolved = new Set<string>()

  for (const message of messages) {
    const parentIri = message.parentIri
    if (
      parentIri &&
      !loadedIris.has(parentIri) &&
      !attemptedIris.has(parentIri)
    ) {
      unresolved.add(parentIri)
    }
  }

  return Array.from(unresolved)
}

export function truncateReplySnippet(
  content: string,
  maxLength: number
): string {
  if (content.length <= maxLength) {
    return content
  }
  return `${content.slice(0, maxLength)}...`
}
