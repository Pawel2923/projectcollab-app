import type { UtcIsoString } from "@/shared/datetime"
import type { ChatType } from "./chat"

export type MentionTriggerChar = "@" | "#"

export interface ChatMentionUser {
  readonly kind: "user"
  readonly id: number
  readonly email: string
  readonly username?: string
  readonly handle: string
}

export interface ChatMentionProject {
  readonly kind: "project"
  readonly id: number
  readonly organizationId: number
  readonly name: string
}

export interface ChatMentionIssue {
  readonly kind: "issue"
  readonly id: number
  readonly key: string
  readonly title: string
  readonly projectId: number | null
  readonly projectName?: string
  readonly organizationId: number
}

export interface ChatMentionSprint {
  readonly kind: "sprint"
  readonly id: number
  readonly name: string
  readonly projectId: number | null
  readonly projectName?: string
  readonly organizationId: number
  readonly startDate: UtcIsoString | null
  readonly endDate: UtcIsoString | null
}

export interface ChatMentionRoom {
  readonly kind: "chat"
  readonly id: number
  readonly organizationId: number
  readonly name: string
  readonly displayName: string
  readonly chatType: ChatType
}

export type ChatResourceMentionTarget =
  ChatMentionProject | ChatMentionIssue | ChatMentionSprint | ChatMentionRoom

export type ChatMentionTarget = ChatMentionUser | ChatResourceMentionTarget

export interface ChatMentionResources {
  readonly projects: readonly ChatMentionProject[]
  readonly issues: readonly ChatMentionIssue[]
  readonly sprints: readonly ChatMentionSprint[]
}

export interface ChatMentionCatalog extends ChatMentionResources {
  readonly users: readonly ChatMentionUser[]
  readonly chats: readonly ChatMentionRoom[]
}

export const EMPTY_CHAT_MENTION_RESOURCES: ChatMentionResources = Object.freeze(
  {
    projects: Object.freeze([]),
    issues: Object.freeze([]),
    sprints: Object.freeze([]),
  }
)

export const EMPTY_CHAT_MENTION_CATALOG: ChatMentionCatalog = Object.freeze({
  users: Object.freeze([]),
  projects: Object.freeze([]),
  issues: Object.freeze([]),
  sprints: Object.freeze([]),
  chats: Object.freeze([]),
})

export type ChatMessageSegment =
  | {
      readonly kind: "text"
      readonly text: string
    }
  | {
      readonly kind: "mention"
      readonly trigger: MentionTriggerChar
      readonly text: string
      readonly target: ChatMentionTarget
    }

export interface ActiveMentionTrigger {
  readonly trigger: MentionTriggerChar
  readonly query: string
  readonly startIndex: number
  readonly endIndex: number
}

export interface ChatMentionSuggestion {
  readonly id: string
  readonly trigger: MentionTriggerChar
  readonly token: string
  readonly primaryLabel: string
  readonly secondaryLabel?: string
  readonly target: ChatMentionTarget
}

export type ChatMentionDestination =
  | {
      readonly kind: "spa-chat"
      readonly organizationId: number
      readonly chatId: number
    }
  | {
      readonly kind: "spa-project"
      readonly organizationId: number
      readonly projectId: number
    }
  | {
      readonly kind: "spa-sprint"
      readonly organizationId: number
      readonly projectId: number
    }
  | {
      /**
       * Temporary fallback for routes not yet migrated to `/spa`.
       * TODO(spa-migration): Replace `legacy-href` with typed TanStack Router
       * SPA destination (`spa-issue`) rendered via `<Link>`.
       */
      readonly kind: "legacy-href"
      readonly resourceKind: "issue"
      readonly href: string
    }
  | {
      readonly kind: "none"
    }
