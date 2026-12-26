import {
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { parseUtcInstant } from "@/shared/datetime"
import { getAppLocale } from "@/shared/i18n"
import { cn } from "@/shared/lib/utils"
import { AppAvatar } from "@/shared/ui"
import type { Result } from "@/shared/result"
import type { EditChatMessageError } from "../../domain/errors/chat-error"
import type { ChatMessage } from "../../domain/models/chat"
import type { ChatMentionCatalog } from "../../domain/models/chat-mention"
import { isMessageEdited } from "../../domain/services/chat-messages"
import { formatSystemChatMessage } from "../format-chat-system-message"
import { MessageContent } from "./MessageContent"
import { MessageEditForm } from "./MessageEditForm"
import { MessageMenu } from "./MessageMenu"
import { ReplyIndicator } from "./ReplyIndicator"

export interface MessageItemProps {
  readonly message: ChatMessage
  readonly currentUserId: number
  readonly isMe: boolean
  readonly showAvatar: boolean
  readonly showHeader: boolean
  readonly parentMessage?: ChatMessage
  readonly mentionCatalog?: ChatMentionCatalog
  readonly isEditing?: boolean
  readonly onReply?: (message: ChatMessage) => void
  readonly onStartEdit?: (message: ChatMessage) => void
  readonly onCancelEdit?: () => void
  readonly onSaveEdit?: (
    messageId: number,
    content: string
  ) => Promise<Result<ChatMessage, EditChatMessageError>>
  readonly onDeleteMessage?: (messageId: number) => void
  readonly onScrollToMessage?: (messageId: number) => void
  readonly isHighlighted?: boolean
}

export function MessageItem({
  message,
  currentUserId,
  isMe,
  showAvatar,
  showHeader,
  parentMessage,
  mentionCatalog,
  isEditing = false,
  onReply,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDeleteMessage,
  onScrollToMessage,
  isHighlighted = false,
}: MessageItemProps) {
  const sender = message.sender
  const senderDisplayName =
    (sender ? getUserDisplayName(sender) : "") || m.chat_unknown_user()

  const parsedDate = parseUtcInstant(message.createdAt)
  const formattedTime = parsedDate
    ? parsedDate.toLocaleTimeString(getAppLocale(), {
        hour: "2-digit",
        minute: "2-digit",
      })
    : ""

  if (message.systemMessage) {
    const formattedSystemText = formatSystemChatMessage(message.systemMessage)
    return (
      <div
        id={`message-${message.id}`}
        className={cn(
          "my-1 flex justify-center px-4",
          isHighlighted && "rounded-lg bg-primary/10 py-1"
        )}
      >
        <div className="inline-flex max-w-full items-center gap-2 rounded-full bg-muted/70 px-3 py-1 text-center text-xs text-muted-foreground">
          <span className="break-words">{formattedSystemText}</span>
          {formattedTime && (
            <time dateTime={message.createdAt} className="shrink-0 text-[10px]">
              {formattedTime}
            </time>
          )}
        </div>
      </div>
    )
  }

  const handleClickParent =
    parentMessage && onScrollToMessage
      ? () => onScrollToMessage(parentMessage.id)
      : undefined

  const edited = isMessageEdited(message)

  const menu = (
    <MessageMenu
      message={message}
      currentUserId={currentUserId}
      onReply={onReply}
      onEditMessage={onStartEdit}
      onDeleteMessage={onDeleteMessage}
    />
  )

  return (
    <div
      id={`message-${message.id}`}
      className={cn(
        "flex gap-3 transition-all duration-300",
        isMe ? "justify-end" : "justify-start",
        isHighlighted && "-mx-2 rounded-lg bg-primary/10 px-2 py-1"
      )}
    >
      {!isMe && (
        <div className="w-8 shrink-0">
          {showAvatar && sender && (
            <AppAvatar
              initials={generateUserInitials(sender)}
              src={sender.imageUrl ?? null}
              size="small"
              ariaLabel={senderDisplayName}
            />
          )}
        </div>
      )}

      <div
        className={cn(
          "flex max-w-[75%] flex-col sm:max-w-[70%]",
          isMe ? "items-end" : "items-start"
        )}
      >
        {showHeader && !isMe && (
          <span className="mb-1 ml-1 text-xs text-muted-foreground">
            {senderDisplayName}
          </span>
        )}

        {parentMessage && (
          <ReplyIndicator
            parentMessage={parentMessage}
            onClickParent={handleClickParent}
          />
        )}

        {isEditing && onCancelEdit && onSaveEdit ? (
          <MessageEditForm
            message={message}
            mentionCatalog={mentionCatalog}
            onCancel={onCancelEdit}
            onSave={onSaveEdit}
          />
        ) : (
          <div className="flex items-center gap-1">
            {isMe && !message.isDeleted && menu}
            <div
              className={cn(
                "relative rounded-2xl px-4 py-2 text-sm",
                isMe
                  ? "rounded-br-none bg-primary text-primary-foreground"
                  : "rounded-bl-none bg-muted text-foreground"
              )}
            >
              {message.isDeleted ? (
                <span
                  className={cn(
                    "italic",
                    isMe
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground"
                  )}
                >
                  {m.chat_message_deleted()}
                </span>
              ) : (
                <MessageContent
                  content={message.content}
                  mentionCatalog={mentionCatalog}
                  isOwnMessage={isMe}
                />
              )}
            </div>
            {!isMe && !message.isDeleted && menu}
          </div>
        )}

        {formattedTime && (
          <div className="mt-1 flex items-center gap-1.5 px-1 text-[10px] text-muted-foreground">
            <time dateTime={message.createdAt}>{formattedTime}</time>
            {edited && <span>{`(${m.chat_message_edited()})`}</span>}
          </div>
        )}
      </div>
    </div>
  )
}
