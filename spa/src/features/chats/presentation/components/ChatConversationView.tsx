import * as React from "react"
import { Link } from "@tanstack/react-router"
import { MessageSquare, RefreshCw } from "lucide-react"
import { useUserContext } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { Button } from "@/shared/ui"
import type { Chat, ChatMember, ChatMessage } from "../../domain/models/chat"
import { useChatMentionCatalog } from "../hooks/use-chat-mention-catalog"
import { useChatMessagesController } from "../hooks/use-chat-messages"
import {
  useChatDetailQuery,
  useInviteChatMemberMutation,
  useRemoveChatMemberMutation,
} from "../hooks/use-organization-chats"
import { ChatParticipantsDialog } from "./ChatParticipantsDialog"
import { ChatRoomHeader } from "./ChatRoomHeader"
import { InviteChatMemberDialog } from "./InviteChatMemberDialog"
import { MessageInput } from "./MessageInput"
import { MessageList } from "./MessageList"
import { useChatsWorkspaceContext } from "./OrganizationChatsLayout"
import { RemoveChatMemberDialog } from "./RemoveChatMemberDialog"

export interface ChatConversationViewProps {
  readonly organizationId: number
  readonly chatId: number
}

interface ChatRoomProps {
  readonly organizationId: number
  readonly chat: Chat
  readonly currentUserId: number
}

function ChatRoom({ organizationId, chat, currentUserId }: ChatRoomProps) {
  const workspace = useChatsWorkspaceContext()
  const messagesController = useChatMessagesController(chat.id)
  const mentionCatalog = useChatMentionCatalog({
    organizationId,
    chat,
    currentUserId,
  })
  const inviteMemberMutation = useInviteChatMemberMutation(
    organizationId,
    chat.id,
    currentUserId
  )
  const removeMemberMutation = useRemoveChatMemberMutation(
    organizationId,
    chat.id,
    currentUserId
  )

  const [replyingTo, setReplyingTo] = React.useState<ChatMessage | null>(null)
  const [editingMessageId, setEditingMessageId] = React.useState<number | null>(
    null
  )
  const [highlightedMessageId, setHighlightedMessageId] = React.useState<
    number | null
  >(null)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)
  const [isInviteOpen, setIsInviteOpen] = React.useState(false)
  const [isParticipantsOpen, setIsParticipantsOpen] = React.useState(false)
  const [memberToRemove, setMemberToRemove] = React.useState<ChatMember | null>(
    null
  )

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
      setEditingMessageId((prev) => (prev === messageId ? null : prev))
    },
    [messagesController.deleteMessageMutation]
  )

  const handleSaveEdit = React.useCallback(
    (messageId: number, content: string) =>
      messagesController.editMessageMutation.mutateAsync({
        messageId,
        content,
      }),
    [messagesController.editMessageMutation]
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
    <div className="flex min-h-0 flex-1 flex-col">
      <ChatRoomHeader
        chat={chat}
        currentUserId={currentUserId}
        onOpenInviteDialog={() => setIsInviteOpen(true)}
        onOpenParticipantsDialog={() => setIsParticipantsOpen(true)}
      />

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
            messagesController.loadOlderError ? m.chat_load_older_error() : null
          }
          onLoadOlder={() => void messagesController.loadOlderMessages()}
          onReply={setReplyingTo}
          editingMessageId={editingMessageId}
          onStartEdit={(message) => setEditingMessageId(message.id)}
          onCancelEdit={() => setEditingMessageId(null)}
          onSaveEdit={handleSaveEdit}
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

      {chat.type === "group" && (
        <>
          <ChatParticipantsDialog
            open={isParticipantsOpen}
            onOpenChange={setIsParticipantsOpen}
            chat={chat}
            currentUserId={currentUserId}
            onRequestRemoveMember={(member) => {
              setIsParticipantsOpen(false)
              setMemberToRemove(member)
            }}
          />

          <RemoveChatMemberDialog
            member={memberToRemove}
            onOpenChange={(open) => {
              if (!open) {
                setMemberToRemove(null)
              }
            }}
            onConfirm={(member) =>
              removeMemberMutation.mutateAsync({
                chat,
                actorUserId: currentUserId,
                chatMemberId: member.id,
              })
            }
          />

          <InviteChatMemberDialog
            open={isInviteOpen}
            onOpenChange={setIsInviteOpen}
            chat={chat}
            currentUserId={currentUserId}
            candidates={workspace?.candidates ?? []}
            onInvite={(candidate) =>
              inviteMemberMutation.mutateAsync({
                chat,
                inviterUserId: currentUserId,
                targetUserId: candidate.userId,
                targetUserIri: candidate.userIri,
              })
            }
          />
        </>
      )}
    </div>
  )
}

export function ChatConversationView({
  organizationId,
  chatId,
}: ChatConversationViewProps) {
  const userContext = useUserContext()
  const currentUserId = userContext?.user?.id ?? null

  const chatQuery = useChatDetailQuery(organizationId, chatId, currentUserId)

  const isLoading =
    Boolean(userContext?.isLoading) ||
    (currentUserId !== null && chatQuery.isLoading)

  if (isLoading) {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col"
        aria-busy="true"
        aria-label={m.chat_loading_aria_label()}
      >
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
    )
  }

  if (
    chatQuery.isError &&
    (chatQuery.error.kind === "not_found" ||
      chatQuery.error.kind === "forbidden")
  ) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <MessageSquare
          className="size-8 text-muted-foreground"
          aria-hidden="true"
        />
        <p className="text-base font-semibold">{m.chat_not_found_title()}</p>
        <p className="max-w-md text-sm text-muted-foreground">
          {m.chat_not_found_description()}
        </p>
        <Button
          variant="outline"
          size="sm"
          render={
            <Link
              to="/organizations/$organizationId/chats"
              params={{ organizationId: String(organizationId) }}
            />
          }
        >
          <span>{m.chat_back_to_chats()}</span>
        </Button>
      </div>
    )
  }

  if (chatQuery.isError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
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
          onClick={() => void chatQuery.refetch()}
          disabled={chatQuery.isFetching}
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          <span>{m.chat_retry_button()}</span>
        </Button>
      </div>
    )
  }

  const chat = chatQuery.data ?? null
  if (!chat || currentUserId === null) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <MessageSquare
          className="size-8 text-muted-foreground"
          aria-hidden="true"
        />
        <p className="text-base font-semibold">{m.chat_not_found_title()}</p>
        <p className="max-w-md text-sm text-muted-foreground">
          {m.chat_not_found_description()}
        </p>
      </div>
    )
  }

  return (
    <ChatRoom
      key={chat.id}
      organizationId={organizationId}
      chat={chat}
      currentUserId={currentUserId}
    />
  )
}
