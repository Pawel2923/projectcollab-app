import {
  Avatar,
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { parseUtcInstant } from "@/shared/datetime"
import { getAppLocale } from "@/shared/i18n"
import { cn } from "@/shared/lib/utils"
import type { ChatMessage } from "../../domain/models/chat"
import { MessageMenu } from "./MessageMenu"
import { ReplyIndicator } from "./ReplyIndicator"

export interface MessageItemProps {
  readonly message: ChatMessage
  readonly currentUserId: number
  readonly isMe: boolean
  readonly showAvatar: boolean
  readonly showHeader: boolean
  readonly parentMessage?: ChatMessage
  readonly onReply?: (message: ChatMessage) => void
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
  onReply,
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

  const handleClickParent =
    parentMessage && onScrollToMessage
      ? () => onScrollToMessage(parentMessage.id)
      : undefined

  const menu = (
    <MessageMenu
      message={message}
      currentUserId={currentUserId}
      onReply={onReply}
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
            <Avatar
              initials={generateUserInitials(sender)}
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
        {showHeader && !isMe && sender && (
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
                  isMe ? "text-primary-foreground/80" : "text-muted-foreground"
                )}
              >
                {m.chat_message_deleted()}
              </span>
            ) : (
              <p className="break-words whitespace-pre-wrap">
                {message.content}
              </p>
            )}
          </div>
          {!isMe && !message.isDeleted && menu}
        </div>

        {formattedTime && (
          <time
            dateTime={message.createdAt}
            className="mt-1 px-1 text-[10px] text-muted-foreground"
          >
            {formattedTime}
          </time>
        )}
      </div>
    </div>
  )
}
