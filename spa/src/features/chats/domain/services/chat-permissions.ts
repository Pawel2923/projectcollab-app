import type {
  Chat,
  ChatParticipantCandidate,
  ChatRoleValue,
} from "../models/chat"

const INVITE_ALLOWED_ROLES: ReadonlySet<ChatRoleValue> = new Set([
  "CREATOR",
  "ADMIN",
  "MODERATOR",
])

export function getUserChatRole(
  chat: Chat,
  userId: number
): ChatRoleValue | null {
  const membership = chat.chatMembers.find((cm) => cm.member.id === userId)
  return membership?.role ?? null
}

export function canInviteMembersToChat(chat: Chat, userId: number): boolean {
  if (chat.type !== "group") {
    return false
  }
  const role = getUserChatRole(chat, userId)
  return role !== null && INVITE_ALLOWED_ROLES.has(role)
}

function matchesCandidateQuery(
  candidate: ChatParticipantCandidate,
  normalizedQuery: string
): boolean {
  if (!normalizedQuery) {
    return true
  }
  const username = candidate.username?.toLowerCase() ?? ""
  const email = candidate.email.toLowerCase()
  return username.includes(normalizedQuery) || email.includes(normalizedQuery)
}

export function filterEligibleChatCandidates(
  candidates: readonly ChatParticipantCandidate[],
  currentUserId: number,
  searchQuery: string = ""
): readonly ChatParticipantCandidate[] {
  const normalizedQuery = searchQuery.trim().toLowerCase()
  return candidates.filter(
    (candidate) =>
      candidate.userId !== currentUserId &&
      matchesCandidateQuery(candidate, normalizedQuery)
  )
}

export function filterInvitableChatCandidates(
  candidates: readonly ChatParticipantCandidate[],
  chat: Chat,
  currentUserId: number,
  searchQuery: string = ""
): readonly ChatParticipantCandidate[] {
  const existingMemberIds = new Set(chat.chatMembers.map((cm) => cm.member.id))
  const normalizedQuery = searchQuery.trim().toLowerCase()

  return candidates.filter(
    (candidate) =>
      candidate.userId !== currentUserId &&
      !existingMemberIds.has(candidate.userId) &&
      matchesCandidateQuery(candidate, normalizedQuery)
  )
}
