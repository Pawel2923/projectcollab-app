import { m } from "@/paraglide/messages"
import type {
  ChatMessage,
  ChatSystemMessageMetadata,
} from "../domain/models/chat"

export function formatSystemChatMessage(
  systemMessage: ChatSystemMessageMetadata
): string {
  const userHandle = `@${systemMessage.targetDisplayName}`
  switch (systemMessage.kind) {
    case "member_joined":
      return m.chat_system_member_joined({ user: userHandle })
    case "member_removed":
      return m.chat_system_member_removed({ user: userHandle })
  }
}

export function formatChatMessageText(message: ChatMessage): string {
  if (message.systemMessage) {
    return formatSystemChatMessage(message.systemMessage)
  }
  return message.content
}
