import * as React from "react"
import { Loader2 } from "lucide-react"
import { m } from "@/paraglide/messages"
import { Button, TooltipProvider } from "@/shared/ui"
import type { Result } from "@/shared/result"
import type { EditChatMessageError } from "../../domain/errors/chat-error"
import type { ChatMessage } from "../../domain/models/chat"
import type { ChatMentionCatalog } from "../../domain/models/chat-mention"
import {
  isOwnMessage,
  isSameSenderGroup,
  shouldShowDateSeparator,
} from "../../domain/services/chat-messages"
import { DateSeparator } from "./DateSeparator"
import { MessageItem } from "./MessageItem"

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect

export interface MessageListProps {
  readonly messages: readonly ChatMessage[]
  readonly currentUserId: number
  readonly parentMessagesByIri: ReadonlyMap<string, ChatMessage>
  readonly mentionCatalog?: ChatMentionCatalog
  readonly hasMore: boolean
  readonly isLoadingOlder: boolean
  readonly loadOlderErrorMessage?: string | null
  readonly onLoadOlder?: () => void
  readonly onReply?: (message: ChatMessage) => void
  readonly editingMessageId?: number | null
  readonly onStartEdit?: (message: ChatMessage) => void
  readonly onCancelEdit?: () => void
  readonly onSaveEdit?: (
    messageId: number,
    content: string
  ) => Promise<Result<ChatMessage, EditChatMessageError>>
  readonly onDeleteMessage?: (messageId: number) => void
  readonly onScrollToMessage?: (messageId: number) => void
  readonly highlightedMessageId?: number | null
}

export function MessageList({
  messages,
  currentUserId,
  parentMessagesByIri,
  mentionCatalog,
  hasMore,
  isLoadingOlder,
  loadOlderErrorMessage,
  onLoadOlder,
  onReply,
  editingMessageId = null,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDeleteMessage,
  onScrollToMessage,
  highlightedMessageId = null,
}: MessageListProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const snapshotRef = React.useRef<{
    count: number
    firstId: number | null
    lastId: number | null
    scrollTop: number
    scrollHeight: number
  }>({
    count: 0,
    firstId: null,
    lastId: null,
    scrollTop: 0,
    scrollHeight: 0,
  })

  const captureScrollPosition = React.useCallback(() => {
    const el = scrollRef.current
    if (!el) {
      return
    }
    snapshotRef.current.scrollTop = el.scrollTop
    snapshotRef.current.scrollHeight = el.scrollHeight
  }, [])

  useIsomorphicLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) {
      return
    }

    const prev = snapshotRef.current
    const nextCount = messages.length
    const nextFirstId = messages[0]?.id ?? null
    const nextLastId = messages[nextCount - 1]?.id ?? null

    if (nextCount > 0) {
      if (prev.count === 0) {
        // Initial load: jump to newest messages at the bottom
        el.scrollTop = el.scrollHeight
      } else if (
        nextCount > prev.count &&
        nextLastId === prev.lastId &&
        nextFirstId !== prev.firstId
      ) {
        // Prepended older messages: preserve current viewport anchor
        const delta = el.scrollHeight - prev.scrollHeight
        el.scrollTop = prev.scrollTop + Math.max(0, delta)
      } else if (nextLastId !== prev.lastId) {
        // New message arrived at the end: scroll to bottom
        el.scrollTop = el.scrollHeight
      }
    }

    snapshotRef.current = {
      count: nextCount,
      firstId: nextFirstId,
      lastId: nextLastId,
      scrollTop: el.scrollTop,
      scrollHeight: el.scrollHeight,
    }
  }, [messages])

  const handleLoadOlderClick = () => {
    captureScrollPosition()
    onLoadOlder?.()
  }

  return (
    <div
      ref={scrollRef}
      onScroll={captureScrollPosition}
      className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4"
    >
      {hasMore && (
        <div className="flex flex-col items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLoadOlderClick}
            disabled={isLoadingOlder}
          >
            {isLoadingOlder && (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>
              {isLoadingOlder
                ? m.chat_loading_older_messages()
                : m.chat_load_older_messages()}
            </span>
          </Button>
          {loadOlderErrorMessage && (
            <p className="text-xs text-destructive" role="alert">
              {loadOlderErrorMessage}
            </p>
          )}
        </div>
      )}

      {messages.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
          <p className="text-base font-medium">{m.chat_no_messages_title()}</p>
          <p className="text-sm">{m.chat_no_messages_subtitle()}</p>
        </div>
      ) : (
        <TooltipProvider delay={200}>
          {messages.map((message, index) => {
            const prevMessage = messages[index - 1]
            const isMe = isOwnMessage(message, currentUserId)
            const showDate = shouldShowDateSeparator(message, prevMessage)
            const sameSenderGroup = isSameSenderGroup(message, prevMessage)
            const showAvatar = !isMe && !sameSenderGroup
            const showHeader = !sameSenderGroup
            const parentMessage = message.parentIri
              ? parentMessagesByIri.get(message.parentIri)
              : undefined

            return (
              <React.Fragment key={message.id}>
                {showDate && <DateSeparator createdAt={message.createdAt} />}
                <MessageItem
                  message={message}
                  currentUserId={currentUserId}
                  isMe={isMe}
                  showAvatar={showAvatar}
                  showHeader={showHeader}
                  parentMessage={parentMessage}
                  mentionCatalog={mentionCatalog}
                  isEditing={editingMessageId === message.id}
                  onReply={onReply}
                  onStartEdit={onStartEdit}
                  onCancelEdit={onCancelEdit}
                  onSaveEdit={onSaveEdit}
                  onDeleteMessage={onDeleteMessage}
                  onScrollToMessage={onScrollToMessage}
                  isHighlighted={highlightedMessageId === message.id}
                />
              </React.Fragment>
            )
          })}
        </TooltipProvider>
      )}
    </div>
  )
}
