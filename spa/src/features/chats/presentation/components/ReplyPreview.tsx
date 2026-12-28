import { X } from "lucide-react"
import { getUserDisplayName } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { Button } from "@/shared/ui"
import type { ChatMessage } from "../../domain/models/chat"
import { truncateReplySnippet } from "../../domain/services/chat-messages"
import { formatChatMessageText } from "../format-chat-system-message"

export interface ReplyPreviewProps {
  readonly message: ChatMessage
  readonly onCancel: () => void
}

export function ReplyPreview({ message, onCancel }: ReplyPreviewProps) {
  const senderLabel =
    (message.sender ? getUserDisplayName(message.sender) : "") ||
    m.chat_unknown_user()

  return (
    <div className="flex items-center gap-2 border-l-4 border-primary bg-muted px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="mb-1 text-xs font-medium text-foreground">
          {m.chat_reply_preview_title({ user: senderLabel })}
        </div>
        <div className="truncate text-sm text-muted-foreground">
          {message.isDeleted
            ? m.chat_message_deleted()
            : truncateReplySnippet(formatChatMessageText(message), 80)}
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onCancel}
        className="shrink-0"
        aria-label={m.chat_reply_cancel_aria_label()}
      >
        <X className="size-4" aria-hidden="true" />
      </Button>
    </div>
  )
}
