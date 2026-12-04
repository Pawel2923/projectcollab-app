import type {
  Chat,
  ChatUserSummary,
  GroupedOrganizationChats,
} from "../models/chat"

export const DIRECT_CHAT_KEY_PREFIX = "__dm__:"

const GENERATED_DM_NAME_PATTERN = /^__dm__:\d+:\d+(?::.+)?$/
const MAX_DIRECT_DISPLAY_PARTICIPANTS = 3

export function buildDirectChatInternalName(
  firstUserId: number,
  secondUserId: number
): string {
  const [minId, maxId] =
    firstUserId <= secondUserId
      ? [firstUserId, secondUserId]
      : [secondUserId, firstUserId]
  return `${DIRECT_CHAT_KEY_PREFIX}${minId}:${maxId}`
}

export function isGeneratedDirectChatName(name: string): boolean {
  const trimmed = name.trim()
  return trimmed.length === 0 || GENERATED_DM_NAME_PATTERN.test(trimmed)
}

export function getDirectChatOtherParticipants(
  chat: Chat,
  currentUserId: number
): readonly ChatUserSummary[] {
  return chat.chatMembers
    .filter((chatMember) => chatMember.member.id !== currentUserId)
    .map((chatMember) => chatMember.member)
}

export function getChatDisplayName(chat: Chat, currentUserId: number): string {
  if (chat.type !== "direct" || !isGeneratedDirectChatName(chat.name)) {
    return chat.name
  }

  const otherParticipants = getDirectChatOtherParticipants(chat, currentUserId)
  if (otherParticipants.length === 0) {
    return chat.name
  }

  const labels = otherParticipants.map(
    (participant) => participant.username?.trim() || participant.email
  )

  if (labels.length <= MAX_DIRECT_DISPLAY_PARTICIPANTS) {
    return labels.join(", ")
  }

  return `${labels.slice(0, MAX_DIRECT_DISPLAY_PARTICIPANTS).join(", ")}...`
}

function compareChatsByDisplayName(
  a: Chat,
  b: Chat,
  currentUserId: number
): number {
  const nameA = getChatDisplayName(a, currentUserId)
  const nameB = getChatDisplayName(b, currentUserId)
  const nameDiff = nameA.localeCompare(nameB, undefined, {
    sensitivity: "base",
  })
  if (nameDiff !== 0) {
    return nameDiff
  }
  return a.id - b.id
}

export function categorizeOrganizationChats(
  chats: readonly Chat[],
  currentUserId: number,
  searchQuery: string = ""
): GroupedOrganizationChats {
  const normalizedQuery = searchQuery.trim().toLowerCase()
  const filtered = normalizedQuery
    ? chats.filter((chat) =>
        getChatDisplayName(chat, currentUserId)
          .toLowerCase()
          .includes(normalizedQuery)
      )
    : chats

  const general: Chat[] = []
  const direct: Chat[] = []
  const group: Chat[] = []

  for (const chat of filtered) {
    switch (chat.type) {
      case "general":
        general.push(chat)
        break
      case "direct":
        direct.push(chat)
        break
      case "group":
      default:
        group.push(chat)
        break
    }
  }

  general.sort((a, b) => compareChatsByDisplayName(a, b, currentUserId))
  direct.sort((a, b) => compareChatsByDisplayName(a, b, currentUserId))
  group.sort((a, b) => compareChatsByDisplayName(a, b, currentUserId))

  return Object.freeze({
    general: Object.freeze(general),
    direct: Object.freeze(direct),
    group: Object.freeze(group),
  })
}
