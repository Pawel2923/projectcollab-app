import type { Chat } from "../models/chat"

export function parseChatId(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isSafeInteger(raw) && raw >= 1 ? raw : null
  }

  if (typeof raw === "string") {
    const trimmed = raw.trim()
    if (!/^[1-9]\d*$/.test(trimmed)) {
      return null
    }
    const parsed = Number.parseInt(trimmed, 10)
    return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null
  }

  return null
}

export function findGeneralChat(chats: readonly Chat[]): Chat | null {
  return chats.find((chat) => chat.type === "general") ?? null
}

export function selectDefaultChat(chats: readonly Chat[]): Chat | null {
  return findGeneralChat(chats) ?? chats[0] ?? null
}

export function doesChatBelongToOrganization(
  chat: Chat,
  organizationId: number
): boolean {
  return chat.organizationId > 0 && chat.organizationId === organizationId
}

export function findExistingDirectChat(
  chats: readonly Chat[],
  currentUserId: number,
  targetUserId: number
): Chat | null {
  if (
    currentUserId <= 0 ||
    targetUserId <= 0 ||
    currentUserId === targetUserId
  ) {
    return null
  }

  return (
    chats.find((chat) => {
      if (chat.type !== "direct") {
        return false
      }
      const memberIds = new Set(chat.chatMembers.map((cm) => cm.member.id))
      return (
        memberIds.size === 2 &&
        memberIds.has(currentUserId) &&
        memberIds.has(targetUserId)
      )
    }) ?? null
  )
}

export function upsertOrganizationChat(
  chats: readonly Chat[],
  incoming: Chat
): readonly Chat[] {
  const existingIndex = chats.findIndex((chat) => chat.id === incoming.id)
  if (existingIndex === -1) {
    return [...chats, incoming]
  }

  return chats.map((chat, index) => (index === existingIndex ? incoming : chat))
}

export function removeOrganizationChat(
  chats: readonly Chat[],
  chatId: number
): readonly Chat[] {
  if (!chats.some((chat) => chat.id === chatId)) {
    return [...chats]
  }
  return chats.filter((chat) => chat.id !== chatId)
}
