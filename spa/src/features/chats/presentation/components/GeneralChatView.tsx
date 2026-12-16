import * as React from "react"
import { Hash, MessageSquare, RefreshCw } from "lucide-react"
import { useUserContext } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { Button, Card, CardContent, StaticCard } from "@/shared/ui"
import type { Chat, ChatMessage } from "../../domain/models/chat"
import { getChatDisplayName } from "../../domain/services/chat-naming"
import { useChatMentionCatalog } from "../hooks/use-chat-mention-catalog"
import { useChatMessagesController } from "../hooks/use-chat-messages"
import { useOrganizationGeneralChatQuery } from "../hooks/use-organization-general-chat"
import { MessageInput } from "./MessageInput"
import { MessageList } from "./MessageList"

export interface GeneralChatViewProps {
  readonly organizationId: number
}

const CONTAINER_CLASSES =
  "mx-auto flex h-[calc(100dvh-9.5rem)] w-full max-w-screen-2xl flex-col p-4 md:h-[calc(100dvh-10.5rem)] md:p-6 lg:h-[calc(100dvh-5.25rem)]"

interface GeneralChatRoomProps {
  readonly chat: Chat
  readonly currentUserId: number
}

function GeneralChatRoom({ chat, currentUserId }: GeneralChatRoomProps) {
  const messagesController = useChatMessagesController(chat.id)
  const mentionCatalog = useChatMentionCatalog({
    organizationId: chat.organizationId,
    chat,
    currentUserId,
  })

  const [replyingTo, setReplyingTo] = React.useState<ChatMessage | null>(null)
  const [highlightedMessageId, setHighlightedMessageId] = React.useState<
    number | null
  >(null)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)

  const highlightTimeoutRef = React.useRef<ReturnType<
    typeof setTimeout
  > | null>(null)

  React.useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current !== null) {
        clearTimeout(highlightTimeoutRef.current)
      }
    }
  }, [])

  const handleScrollToMessage = React.useCallback((messageId: number) => {
    if (typeof document === "undefined") {
      return
    }
    const element = document.getElementById(`message-${messageId}`)
    if (!element) {
      return
    }

    element.scrollIntoView({ behavior: "smooth", block: "center" })
    setHighlightedMessageId(messageId)

    if (highlightTimeoutRef.current !== null) {
      clearTimeout(highlightTimeoutRef.current)
    }
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedMessageId(null)
      highlightTimeoutRef.current = null
    }, 2000)
  }, [])

  const handleDeleteMessage = React.useCallback(
    async (messageId: number) => {
      setDeleteError(null)
      const result = await messagesController.deleteMessageMutation.mutateAsync(
        { messageId }
      )
      if (!result.ok) {
        setDeleteError(m.chat_delete_error())
        return
      }
      setReplyingTo((prev) => (prev?.id === messageId ? null : prev))
    },
    [messagesController.deleteMessageMutation]
  )

  const liveReplyingTo = React.useMemo(() => {
    if (!replyingTo) {
      return null
    }
    const latest =
      messagesController.messages.find((msg) => msg.id === replyingTo.id) ??
      replyingTo
    return latest.isDeleted ? null : latest
  }, [messagesController.messages, replyingTo])

  return (
    <div className={CONTAINER_CLASSES}>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground">
        <header className="flex items-center gap-3 border-b border-border px-4 py-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Hash className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold">
              {getChatDisplayName(
                chat,
                currentUserId,
                m.chat_general_default_name()
              )}
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              {m.chat_general_header_subtitle()}
            </p>
          </div>
        </header>

        {deleteError && (
          <div
            role="alert"
            className="border-b border-destructive/20 bg-destructive/10 px-4 py-2 text-xs text-destructive"
          >
            {deleteError}
          </div>
        )}

        {messagesController.isInitialLoading ? (
          <div
            className="flex-1 space-y-4 p-4"
            aria-busy="true"
            aria-label={m.chat_loading_aria_label()}
          >
            <div className="h-12 w-2/3 animate-pulse rounded-2xl bg-muted" />
            <div className="ml-auto h-12 w-1/2 animate-pulse rounded-2xl bg-muted" />
            <div className="h-16 w-3/5 animate-pulse rounded-2xl bg-muted" />
          </div>
        ) : messagesController.isInitialError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-destructive">
              {m.chat_messages_load_error()}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void messagesController.refetchInitial()}
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>{m.chat_retry_button()}</span>
            </Button>
          </div>
        ) : (
          <MessageList
            messages={messagesController.messages}
            currentUserId={currentUserId}
            parentMessagesByIri={messagesController.parentMessagesByIri}
            mentionCatalog={mentionCatalog}
            hasMore={messagesController.hasMore}
            isLoadingOlder={messagesController.isLoadingOlder}
            loadOlderErrorMessage={
              messagesController.loadOlderError
                ? m.chat_load_older_error()
                : null
            }
            onLoadOlder={() => void messagesController.loadOlderMessages()}
            onReply={setReplyingTo}
            onDeleteMessage={(messageId) => void handleDeleteMessage(messageId)}
            onScrollToMessage={handleScrollToMessage}
            highlightedMessageId={highlightedMessageId}
          />
        )}

        <MessageInput
          chatIri={chat.iri}
          replyingTo={liveReplyingTo}
          mentionCatalog={mentionCatalog}
          onCancelReply={() => setReplyingTo(null)}
          onSendMessage={(payload) =>
            messagesController.sendMessageMutation.mutateAsync(payload)
          }
        />
      </div>
    </div>
  )
}

export function GeneralChatView({ organizationId }: GeneralChatViewProps) {
  const userContext = useUserContext()
  const currentUserId = userContext?.user?.id ?? null

  const generalChatQuery = useOrganizationGeneralChatQuery(
    organizationId,
    currentUserId
  )
  const generalChat = generalChatQuery.data ?? null

  const isLoadingChat =
    Boolean(userContext?.isLoading) ||
    (currentUserId !== null && generalChatQuery.isLoading)

  if (isLoadingChat) {
    return (
      <div
        className={CONTAINER_CLASSES}
        aria-busy="true"
        aria-label={m.chat_loading_aria_label()}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground">
          <div className="flex items-center gap-3 border-b border-border px-4 py-3">
            <div className="size-8 animate-pulse rounded-lg bg-muted" />
            <div className="space-y-1.5">
              <div className="h-4 w-32 animate-pulse rounded bg-muted" />
              <div className="h-3 w-44 animate-pulse rounded bg-muted" />
            </div>
          </div>
          <div className="flex-1 space-y-4 p-4">
            <div className="h-12 w-2/3 animate-pulse rounded-2xl bg-muted" />
            <div className="ml-auto h-12 w-1/2 animate-pulse rounded-2xl bg-muted" />
            <div className="h-16 w-3/5 animate-pulse rounded-2xl bg-muted" />
          </div>
          <div className="border-t border-border p-4">
            <div className="h-12 w-full animate-pulse rounded-md bg-muted" />
          </div>
        </div>
      </div>
    )
  }

  if (generalChatQuery.isError) {
    return (
      <div className={CONTAINER_CLASSES}>
        <Card className="flex flex-1 items-center justify-center">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-base font-semibold text-destructive">
              {m.chat_load_error_title()}
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              {m.chat_load_error_description()}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void generalChatQuery.refetch()}
              disabled={generalChatQuery.isFetching}
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>{m.chat_retry_button()}</span>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!generalChat || currentUserId === null) {
    return (
      <div className={CONTAINER_CLASSES}>
        <StaticCard className="flex flex-1 items-center justify-center">
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <MessageSquare
              className="size-8 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-base font-semibold">
              {m.chat_empty_not_found_title()}
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              {m.chat_empty_not_found_description()}
            </p>
          </CardContent>
        </StaticCard>
      </div>
    )
  }

  return (
    <GeneralChatRoom
      key={generalChat.id}
      chat={generalChat}
      currentUserId={currentUserId}
    />
  )
}
