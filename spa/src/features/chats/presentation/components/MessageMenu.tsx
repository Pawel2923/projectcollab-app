import { EllipsisVertical, Pencil, Reply, Trash2 } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui"
import type { ChatMessage } from "../../domain/models/chat"
import {
  canDeleteMessage,
  canEditMessage,
  canReplyToMessage,
} from "../../domain/services/chat-messages"

export interface MessageMenuProps {
  readonly message: ChatMessage
  readonly currentUserId: number
  readonly onReply?: (message: ChatMessage) => void
  readonly onEditMessage?: (message: ChatMessage) => void
  readonly onDeleteMessage?: (messageId: number) => void
}

export function MessageMenu({
  message,
  currentUserId,
  onReply,
  onEditMessage,
  onDeleteMessage,
}: MessageMenuProps) {
  const canReply = canReplyToMessage(message)
  const canEdit = canEditMessage(message, currentUserId)
  const canDelete = canDeleteMessage(message, currentUserId)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="circular"
            size="icon-sm"
            aria-label={m.chat_message_menu_aria_label()}
            className="rounded-full text-muted-foreground"
          />
        }
      >
        <EllipsisVertical className="size-4" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuItem
            disabled={!canReply}
            onClick={() => {
              if (canReply && onReply) {
                onReply(message)
              }
            }}
          >
            <Reply className="size-4" aria-hidden="true" />
            <span>{m.chat_action_reply()}</span>
          </DropdownMenuItem>
          {canEdit && onEditMessage && (
            <DropdownMenuItem onClick={() => onEditMessage(message)}>
              <Pencil className="size-4" aria-hidden="true" />
              <span>{m.chat_action_edit()}</span>
            </DropdownMenuItem>
          )}
          {canDelete && onDeleteMessage && (
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onDeleteMessage(message.id)}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              <span>{m.chat_action_delete()}</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
