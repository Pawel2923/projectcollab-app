import type { Chat } from "../models/chat"
import {
  EMPTY_CHAT_MENTION_RESOURCES,
  type ActiveMentionTrigger,
  type ChatMentionCatalog,
  type ChatMentionDestination,
  type ChatMentionIssue,
  type ChatMentionProject,
  type ChatMentionResources,
  type ChatMentionRoom,
  type ChatMentionSprint,
  type ChatMentionSuggestion,
  type ChatMentionTarget,
  type ChatMentionUser,
  type ChatMessageSegment,
  type MentionTriggerChar,
} from "../models/chat-mention"
import { getChatDisplayName, isGeneratedDirectChatName } from "./chat-naming"

const START_BOUNDARY_REGEX = /[\s([{"']/
const END_BOUNDARY_REGEX = /[\s.,!?;:)\]}"']/
const MAX_TRIGGER_QUERY_LENGTH = 64
const DEFAULT_SUGGESTION_LIMIT = 8

const RESOURCE_KIND_PRIORITY: Readonly<
  Record<
    | ChatMentionIssue["kind"]
    | ChatMentionProject["kind"]
    | ChatMentionSprint["kind"]
    | ChatMentionRoom["kind"],
    number
  >
> = {
  issue: 0,
  project: 1,
  sprint: 2,
  chat: 3,
}

export interface BuildChatMentionCatalogParams {
  readonly chat: Chat | null
  readonly organizationChats: readonly Chat[]
  readonly resources?: ChatMentionResources | null
  readonly currentUserId: number
  readonly generalChatLabel?: string
}

export interface AppliedMentionResult {
  readonly nextText: string
  readonly nextCursorIndex: number
}

interface IndexedMentionToken {
  readonly token: string
  readonly normalizedToken: string
  readonly priority: number
  readonly target: ChatMentionTarget
}

function isValidStartBoundary(text: string, index: number): boolean {
  if (index <= 0) {
    return true
  }
  const previousChar = text[index - 1]
  return previousChar !== undefined && START_BOUNDARY_REGEX.test(previousChar)
}

function isValidEndBoundary(text: string, endIndex: number): boolean {
  if (endIndex >= text.length) {
    return true
  }
  const nextChar = text[endIndex]
  return nextChar !== undefined && END_BOUNDARY_REGEX.test(nextChar)
}

function buildMentionUsers(chat: Chat | null): readonly ChatMentionUser[] {
  if (!chat) {
    return Object.freeze([])
  }

  const byId = new Map<number, ChatMentionUser>()
  for (const chatMember of chat.chatMembers) {
    const { id, email, username } = chatMember.member
    if (byId.has(id)) {
      continue
    }
    const trimmedUsername = username?.trim() || undefined
    const handle = trimmedUsername || email.trim()
    if (!handle) {
      continue
    }

    byId.set(
      id,
      Object.freeze({
        kind: "user",
        id,
        email,
        username: trimmedUsername,
        handle,
      })
    )
  }

  return Object.freeze(
    Array.from(byId.values()).sort((a, b) => {
      const diff = a.handle.localeCompare(b.handle, undefined, {
        sensitivity: "base",
      })
      return diff !== 0 ? diff : a.id - b.id
    })
  )
}

function buildMentionRooms(
  organizationChats: readonly Chat[],
  currentUserId: number,
  generalChatLabel?: string
): readonly ChatMentionRoom[] {
  const byId = new Map<number, ChatMentionRoom>()

  for (const chatItem of organizationChats) {
    if (byId.has(chatItem.id)) {
      continue
    }
    const displayName = getChatDisplayName(
      chatItem,
      currentUserId,
      generalChatLabel
    ).trim()
    if (!displayName) {
      continue
    }

    byId.set(
      chatItem.id,
      Object.freeze({
        kind: "chat",
        id: chatItem.id,
        organizationId: chatItem.organizationId,
        name: chatItem.name,
        displayName,
        chatType: chatItem.type,
      })
    )
  }

  return Object.freeze(Array.from(byId.values()))
}

export function buildChatMentionCatalog(
  params: BuildChatMentionCatalogParams
): ChatMentionCatalog {
  const resources = params.resources ?? EMPTY_CHAT_MENTION_RESOURCES

  return Object.freeze({
    users: buildMentionUsers(params.chat),
    projects: resources.projects,
    issues: resources.issues,
    sprints: resources.sprints,
    chats: buildMentionRooms(
      params.organizationChats,
      params.currentUserId,
      params.generalChatLabel
    ),
  })
}

function compareIndexedTokens(
  a: IndexedMentionToken,
  b: IndexedMentionToken
): number {
  const lengthDiff = b.normalizedToken.length - a.normalizedToken.length
  if (lengthDiff !== 0) {
    return lengthDiff
  }
  const priorityDiff = a.priority - b.priority
  if (priorityDiff !== 0) {
    return priorityDiff
  }
  return a.target.id - b.target.id
}

function buildUserTokens(
  users: readonly ChatMentionUser[]
): readonly IndexedMentionToken[] {
  const tokens: IndexedMentionToken[] = []

  for (const user of users) {
    const added = new Set<string>()
    const candidates = [user.username?.trim(), user.email.trim()]

    for (const candidate of candidates) {
      if (!candidate) {
        continue
      }
      const normalized = candidate.toLowerCase()
      if (added.has(normalized)) {
        continue
      }
      added.add(normalized)
      tokens.push({
        token: candidate,
        normalizedToken: normalized,
        priority: 0,
        target: user,
      })
    }
  }

  tokens.sort(compareIndexedTokens)
  return tokens
}

function buildResourceTokens(
  catalog: ChatMentionCatalog
): readonly IndexedMentionToken[] {
  const tokens: IndexedMentionToken[] = []

  for (const issue of catalog.issues) {
    const key = issue.key.trim()
    if (!key) {
      continue
    }
    tokens.push({
      token: key,
      normalizedToken: key.toLowerCase(),
      priority: RESOURCE_KIND_PRIORITY.issue,
      target: issue,
    })
  }

  for (const project of catalog.projects) {
    const name = project.name.trim()
    if (!name) {
      continue
    }
    tokens.push({
      token: name,
      normalizedToken: name.toLowerCase(),
      priority: RESOURCE_KIND_PRIORITY.project,
      target: project,
    })
  }

  for (const sprint of catalog.sprints) {
    const name = sprint.name.trim()
    if (!name) {
      continue
    }
    tokens.push({
      token: name,
      normalizedToken: name.toLowerCase(),
      priority: RESOURCE_KIND_PRIORITY.sprint,
      target: sprint,
    })
  }

  for (const chat of catalog.chats) {
    const displayName = chat.displayName.trim()
    const added = new Set<string>()

    if (displayName) {
      const normalizedDisplay = displayName.toLowerCase()
      added.add(normalizedDisplay)
      tokens.push({
        token: displayName,
        normalizedToken: normalizedDisplay,
        priority: RESOURCE_KIND_PRIORITY.chat,
        target: chat,
      })
    }

    const rawName = chat.name.trim()
    if (rawName && !isGeneratedDirectChatName(rawName)) {
      const normalizedRaw = rawName.toLowerCase()
      if (!added.has(normalizedRaw)) {
        tokens.push({
          token: rawName,
          normalizedToken: normalizedRaw,
          priority: RESOURCE_KIND_PRIORITY.chat,
          target: chat,
        })
      }
    }
  }

  tokens.sort(compareIndexedTokens)
  return tokens
}

function pushTextSegment(segments: ChatMessageSegment[], text: string): void {
  if (!text) {
    return
  }

  const last = segments[segments.length - 1]
  if (last && last.kind === "text") {
    segments[segments.length - 1] = {
      kind: "text",
      text: `${last.text}${text}`,
    }
    return
  }

  segments.push({ kind: "text", text })
}

export function parseChatMentions(
  content: string,
  catalog: ChatMentionCatalog
): readonly ChatMessageSegment[] {
  if (!content) {
    return []
  }

  const userTokens = buildUserTokens(catalog.users)
  const resourceTokens = buildResourceTokens(catalog)
  if (userTokens.length === 0 && resourceTokens.length === 0) {
    return [{ kind: "text", text: content }]
  }

  const normalizedContent = content.toLowerCase()
  const segments: ChatMessageSegment[] = []
  let cursor = 0
  let textBufferStart = 0

  while (cursor < content.length) {
    const ch = content[cursor]
    if ((ch === "@" || ch === "#") && isValidStartBoundary(content, cursor)) {
      const candidates = ch === "@" ? userTokens : resourceTokens
      let matched: IndexedMentionToken | null = null

      for (const candidate of candidates) {
        const endIndex = cursor + 1 + candidate.normalizedToken.length
        if (
          endIndex <= content.length &&
          normalizedContent.startsWith(candidate.normalizedToken, cursor + 1) &&
          isValidEndBoundary(content, endIndex)
        ) {
          matched = candidate
          break
        }
      }

      if (matched) {
        if (cursor > textBufferStart) {
          pushTextSegment(segments, content.slice(textBufferStart, cursor))
        }
        const matchEnd = cursor + 1 + matched.normalizedToken.length
        segments.push({
          kind: "mention",
          trigger: ch,
          text: content.slice(cursor, matchEnd),
          target: matched.target,
        })
        cursor = matchEnd
        textBufferStart = matchEnd
        continue
      }
    }

    cursor += 1
  }

  if (textBufferStart < content.length) {
    pushTextSegment(segments, content.slice(textBufferStart))
  }

  return segments
}

export function detectActiveMentionTrigger(
  text: string,
  cursorIndex: number
): ActiveMentionTrigger | null {
  const clampedCursor = Math.max(0, Math.min(cursorIndex, text.length))
  const lineStart = text.lastIndexOf("\n", clampedCursor - 1) + 1

  for (let index = clampedCursor - 1; index >= lineStart; index -= 1) {
    const ch = text[index]
    if (ch !== "@" && ch !== "#") {
      continue
    }

    if (!isValidStartBoundary(text, index)) {
      continue
    }

    const query = text.slice(index + 1, clampedCursor)
    if (
      query.length > MAX_TRIGGER_QUERY_LENGTH ||
      /^\s/.test(query) ||
      /[\r\n]/.test(query)
    ) {
      return null
    }

    return Object.freeze({
      trigger: ch,
      query,
      startIndex: index,
      endIndex: clampedCursor,
    })
  }

  return null
}

function scoreMatch(
  needle: string,
  primary: string,
  secondary?: string
): number | null {
  if (!needle) {
    return 0
  }

  const normalizedPrimary = primary.toLowerCase()
  if (normalizedPrimary === needle) {
    return 0
  }
  if (normalizedPrimary.startsWith(needle)) {
    return 1
  }
  if (normalizedPrimary.includes(needle)) {
    return 2
  }

  if (secondary) {
    const normalizedSecondary = secondary.toLowerCase()
    if (normalizedSecondary.startsWith(needle)) {
      return 3
    }
    if (normalizedSecondary.includes(needle)) {
      return 4
    }
  }

  return null
}

interface RankedSuggestion {
  readonly suggestion: ChatMentionSuggestion
  readonly matchRank: number
  readonly kindPriority: number
}

function toUserSuggestion(user: ChatMentionUser): ChatMentionSuggestion {
  return Object.freeze({
    id: `user:${user.id}`,
    trigger: "@",
    token: user.handle,
    primaryLabel: user.handle,
    secondaryLabel:
      user.username && user.username !== user.email ? user.email : undefined,
    target: user,
  })
}

function toResourceSuggestions(catalog: ChatMentionCatalog): readonly {
  readonly suggestion: ChatMentionSuggestion
  readonly kindPriority: number
}[] {
  const items: Array<{
    readonly suggestion: ChatMentionSuggestion
    readonly kindPriority: number
  }> = []

  for (const issue of catalog.issues) {
    items.push({
      kindPriority: RESOURCE_KIND_PRIORITY.issue,
      suggestion: Object.freeze({
        id: `issue:${issue.id}`,
        trigger: "#",
        token: issue.key,
        primaryLabel: issue.key,
        secondaryLabel: issue.title || issue.projectName,
        target: issue,
      }),
    })
  }

  for (const project of catalog.projects) {
    items.push({
      kindPriority: RESOURCE_KIND_PRIORITY.project,
      suggestion: Object.freeze({
        id: `project:${project.id}`,
        trigger: "#",
        token: project.name,
        primaryLabel: project.name,
        target: project,
      }),
    })
  }

  for (const sprint of catalog.sprints) {
    items.push({
      kindPriority: RESOURCE_KIND_PRIORITY.sprint,
      suggestion: Object.freeze({
        id: `sprint:${sprint.id}`,
        trigger: "#",
        token: sprint.name,
        primaryLabel: sprint.name,
        secondaryLabel: sprint.projectName,
        target: sprint,
      }),
    })
  }

  for (const chat of catalog.chats) {
    items.push({
      kindPriority: RESOURCE_KIND_PRIORITY.chat,
      suggestion: Object.freeze({
        id: `chat:${chat.id}`,
        trigger: "#",
        token: chat.displayName,
        primaryLabel: chat.displayName,
        target: chat,
      }),
    })
  }

  return items
}

export function filterMentionSuggestions(
  catalog: ChatMentionCatalog,
  trigger: MentionTriggerChar,
  query: string,
  limit: number = DEFAULT_SUGGESTION_LIMIT
): readonly ChatMentionSuggestion[] {
  const needle = query.toLowerCase()
  const ranked: RankedSuggestion[] = []

  if (trigger === "@") {
    for (const user of catalog.users) {
      const suggestion = toUserSuggestion(user)
      const rank = scoreMatch(
        needle,
        suggestion.primaryLabel,
        suggestion.secondaryLabel
      )
      if (rank !== null) {
        ranked.push({
          suggestion,
          matchRank: rank,
          kindPriority: 0,
        })
      }
    }
  } else {
    for (const entry of toResourceSuggestions(catalog)) {
      const rank = scoreMatch(
        needle,
        entry.suggestion.primaryLabel,
        entry.suggestion.secondaryLabel
      )
      if (rank !== null) {
        ranked.push({
          suggestion: entry.suggestion,
          matchRank: rank,
          kindPriority: entry.kindPriority,
        })
      }
    }
  }

  ranked.sort((a, b) => {
    const rankDiff = a.matchRank - b.matchRank
    if (rankDiff !== 0) {
      return rankDiff
    }
    const kindDiff = a.kindPriority - b.kindPriority
    if (kindDiff !== 0) {
      return kindDiff
    }
    const labelDiff = a.suggestion.primaryLabel.localeCompare(
      b.suggestion.primaryLabel,
      undefined,
      { sensitivity: "base" }
    )
    if (labelDiff !== 0) {
      return labelDiff
    }
    return a.suggestion.target.id - b.suggestion.target.id
  })

  return Object.freeze(ranked.slice(0, limit).map((entry) => entry.suggestion))
}

export function applyMentionSuggestion(
  currentText: string,
  activeTrigger: ActiveMentionTrigger,
  suggestion: ChatMentionSuggestion
): AppliedMentionResult {
  const before = currentText.slice(0, activeTrigger.startIndex)
  const after = currentText.slice(activeTrigger.endIndex)
  const inserted = `${suggestion.trigger}${suggestion.token}`
  const hasTrailingSpace = after.startsWith(" ")
  const spacer = hasTrailingSpace ? "" : " "
  const nextText = `${before}${inserted}${spacer}${after}`
  const nextCursorIndex = before.length + inserted.length + 1

  return Object.freeze({
    nextText,
    nextCursorIndex,
  })
}

/**
 * Resolves navigation destination for a parsed mention target.
 *
 * @remarks
 * `#chat` mentions target a migrated `/spa` route and navigate client-side via
 * TanStack Router `<Link>`. `#project`, `#issue`, and `#sprint` mentions
 * temporarily return `legacy-href` destinations while those views still live in
 * `/frontend`. Once the Projects, Issues, and Sprints views are migrated to
 * `/spa`, replace these `legacy-href` branches with typed TanStack Router SPA
 * destinations so all resource mentions use client-side navigation.
 */
export function getMentionDestination(
  target: ChatMentionTarget
): ChatMentionDestination {
  switch (target.kind) {
    case "chat":
      return Object.freeze({
        kind: "spa-chat",
        organizationId: target.organizationId,
        chatId: target.id,
      })

    case "project":
      return Object.freeze({
        kind: "legacy-href",
        resourceKind: "project",
        href: `/organizations/${target.organizationId}/projects/${target.id}/summary`,
      })

    case "issue":
      if (target.projectId === null) {
        return Object.freeze({ kind: "none" })
      }
      return Object.freeze({
        kind: "legacy-href",
        resourceKind: "issue",
        href: `/organizations/${target.organizationId}/projects/${target.projectId}/issues/${target.id}`,
      })

    case "sprint":
      if (target.projectId === null) {
        return Object.freeze({ kind: "none" })
      }
      return Object.freeze({
        kind: "legacy-href",
        resourceKind: "sprint",
        href: `/organizations/${target.organizationId}/projects/${target.projectId}/sprints`,
      })

    case "user":
    default:
      return Object.freeze({ kind: "none" })
  }
}
