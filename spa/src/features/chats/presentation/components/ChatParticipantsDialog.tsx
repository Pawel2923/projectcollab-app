import { UserMinus } from "lucide-react"
import {
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import { m } from "@/paraglide/messages"
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  AppAvatar,
} from "@/shared/ui"
import type { Chat, ChatMember } from "../../domain/models/chat"
import { canRemoveChatParticipant } from "../../domain/services/chat-permissions"

export interface ChatParticipantsDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly chat: Chat
  readonly currentUserId: number
  readonly onRequestRemoveMember?: (member: ChatMember) => void
}

export function ChatParticipantsDialog({
  open,
  onOpenChange,
  chat,
  currentUserId,
  onRequestRemoveMember,
}: ChatParticipantsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {m.chat_participants_title()} ({chat.chatMembers.length})
          </DialogTitle>
          <DialogDescription>
            {m.chat_participants_dialog_description()}
          </DialogDescription>
        </DialogHeader>

        <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
          {chat.chatMembers.map((chatMember) => {
            const memberName = getUserDisplayName(chatMember.member)
            const isCurrentUser = chatMember.member.id === currentUserId
            const isCreator = chatMember.role === "CREATOR"
            const canRemove =
              Boolean(onRequestRemoveMember) &&
              canRemoveChatParticipant(chat, currentUserId, chatMember)

            return (
              <li
                key={chatMember.id}
                className="flex items-center justify-between gap-3 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <AppAvatar
                    initials={generateUserInitials(chatMember.member)}
                    src={chatMember.member.imageUrl ?? null}
                    size="small"
                    ariaLabel={memberName}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium">
                        {memberName}
                      </span>
                      {isCurrentUser && (
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {m.chat_participants_you_suffix()}
                        </span>
                      )}
                    </div>
                    {chatMember.member.username && (
                      <p className="truncate text-xs text-muted-foreground">
                        {chatMember.member.email}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {isCreator && (
                    <Badge variant="secondary">
                      {m.chat_participants_creator_badge()}
                    </Badge>
                  )}
                  {canRemove && onRequestRemoveMember && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onRequestRemoveMember(chatMember)}
                      aria-label={m.chat_remove_member_aria_label({
                        member: memberName,
                      })}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <UserMinus className="size-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {m.chat_participants_close()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
