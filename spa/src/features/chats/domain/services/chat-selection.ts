import type { Chat } from "../models/chat"

export function findGeneralChat(chats: readonly Chat[]): Chat | null {
  return chats.find((chat) => chat.type === "general") ?? null
}
