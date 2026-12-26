import type { UtcIsoString } from "@/shared/datetime"

export type ChatType = "general" | "direct" | "group"

export type ChatRoleValue = "CREATOR" | "ADMIN" | "MODERATOR" | "MEMBER"

export interface ChatUserSummary {
  readonly id: number
  readonly email: string
  readonly username?: string
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ChatMember {
  readonly id: number
  readonly chatIri: string
  readonly member: ChatUserSummary
  readonly role: ChatRoleValue | null
  readonly joinedAt: UtcIsoString
}

export interface Chat {
  readonly id: number
  readonly iri: string
  readonly name: string
  readonly type: ChatType
  readonly organizationId: number
  readonly organizationIri: string
  readonly chatMembers: readonly ChatMember[]
  readonly linkedProjectId?: number | null
}

export interface GroupedOrganizationChats {
  readonly general: readonly Chat[]
  readonly direct: readonly Chat[]
  readonly group: readonly Chat[]
}

export interface ChatParticipantCandidate {
  readonly userId: number
  readonly userIri: string
  readonly email: string
  readonly username?: string
  readonly imageUrl?: string | null
}

export interface CreateDirectChatOutcome {
  readonly chat: Chat
  readonly wasCreated: boolean
}

export type ChatSystemMessageKind = "member_joined" | "member_removed"

export interface ChatSystemMessageMetadata {
  readonly kind: ChatSystemMessageKind
  readonly targetDisplayName: string
}

export interface ChatMessage {
  readonly id: number
  readonly iri: string
  readonly chatIri: string
  readonly content: string
  readonly sender: ChatUserSummary | null
  readonly createdAt: UtcIsoString
  readonly updatedAt: UtcIsoString | null
  readonly isDeleted: boolean
  readonly parentIri: string | null
  readonly systemMessage?: ChatSystemMessageMetadata | null
}

export interface OlderMessagesProbe {
  readonly latestMessage: ChatMessage | null
  readonly totalOlderMessages: number
}

export interface InitialChatMessagesBatch {
  readonly messages: readonly ChatMessage[]
  readonly remainingOlderMessages: number
  readonly oldestLoadedDateIso: UtcIsoString
}

export interface OlderChatMessagesBatch {
  readonly messages: readonly ChatMessage[]
  readonly remainingOlderMessages: number
  readonly oldestLoadedDateIso: UtcIsoString
}
