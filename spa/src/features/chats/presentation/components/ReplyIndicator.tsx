import { CornerDownRight } from "lucide-react"
import { getUserDisplayName } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import type { ChatMessage } from "../../domain/models/chat"
import { truncateReplySnippet } from "../../domain/services/chat-messages"
import { formatChatMessageText } from "../format-chat-system-message"

export interface ReplyIndicatorProps {
  readonly parentMessage: ChatMessage
  readonly onClickParent?: () => void
}

export function ReplyIndicator({
  parentMessage,
  onClickParent,
}: ReplyIndicatorProps) {
  const senderLabel =
    (parentMessage.sender ? getUserDisplayName(parentMessage.sender) : "") ||
    m.chat_unknown_user()

  return (
    <div
      className={cn(
        "mb-2 flex items-start gap-2 rounded-lg border-l-4 border-primary/50 bg-muted px-3 py-2 transition-colors",
        onClickParent ? "cursor-pointer hover:bg-secondary" : "cursor-default"
      )}
      onClick={onClickParent}
      role={onClickParent ? "button" : undefined}
      tabIndex={onClickParent ? 0 : undefined}
      aria-label={
        onClickParent
          ? m.chat_reply_jump_aria_label({ user: senderLabel })
          : undefined
      }
      onKeyDown={
        onClickParent
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault()
                onClickParent()
              }
            }
          : undefined
      }
    >
      <CornerDownRight
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 text-xs font-medium text-foreground">
          {senderLabel}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {parentMessage.isDeleted
            ? m.chat_message_deleted()
            : truncateReplySnippet(formatChatMessageText(parentMessage), 50)}
        </div>
      </div>
    </div>
  )
}
