import type {
  Chat,
  ChatUserSummary,
  GroupedOrganizationChats,
} from "../models/chat"

export const DIRECT_CHAT_KEY_PREFIX = "__dm__:"

const GENERATED_DM_NAME_PATTERN = /^__dm__:\d+:\d+(?::.+)?$/
const MAX_DIRECT_DISPLAY_PARTICIPANTS = 3

const DEFAULT_GENERAL_CHAT_NAMES: ReadonlySet<string> = new Set([
  "",
  "general",
  "ogólny",
  "ogolny",
])

export function isDefaultGeneralChatName(name: string): boolean {
  return DEFAULT_GENERAL_CHAT_NAMES.has(name.trim().toLowerCase())
}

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

export function getChatDisplayName(
  chat: Chat,
  currentUserId: number,
  generalChatLabel?: string
): string {
  if (
    chat.type === "general" &&
    generalChatLabel !== undefined &&
    isDefaultGeneralChatName(chat.name)
  ) {
    return generalChatLabel
  }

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
  currentUserId: number,
  generalChatLabel?: string
): number {
  const nameA = getChatDisplayName(a, currentUserId, generalChatLabel)
  const nameB = getChatDisplayName(b, currentUserId, generalChatLabel)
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
  searchQuery: string = "",
  generalChatLabel?: string
): GroupedOrganizationChats {
  const normalizedQuery = searchQuery.trim().toLowerCase()
  const filtered = normalizedQuery
    ? chats.filter((chat) =>
        getChatDisplayName(chat, currentUserId, generalChatLabel)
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

  general.sort((a, b) =>
    compareChatsByDisplayName(a, b, currentUserId, generalChatLabel)
  )
  direct.sort((a, b) =>
    compareChatsByDisplayName(a, b, currentUserId, generalChatLabel)
  )
  group.sort((a, b) =>
    compareChatsByDisplayName(a, b, currentUserId, generalChatLabel)
  )

  return Object.freeze({
    general: Object.freeze(general),
    direct: Object.freeze(direct),
    group: Object.freeze(group),
  })
}
